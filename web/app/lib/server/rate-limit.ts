import "server-only";

import { createHash } from "crypto";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { RateLimiterMemory, RateLimiterRedis } from "rate-limiter-flexible";
import { createClient } from "redis";

import { env } from "@/env";
import { decrypt } from "@/app/lib/session";

type RateLimitPolicyName =
  | "authBootstrap"
  | "authLoginCheck"
  | "authEmailProbe"
  | "general"
  | "sensitiveWrite"
  | "abuseProne"
  | "flagToggle";

type RateLimitKeyMode = "hybrid" | "ip";

type RouteHandler<TRequest extends Request, TArgs extends unknown[], TResponse extends Response> = (
  request: TRequest,
  ...args: TArgs
) => Promise<TResponse>;

type PolicyDefinition = {
  duration: number;
  keyMode: RateLimitKeyMode;
  points: number;
};

type RateLimitOutcome = {
  limit: number;
  msBeforeNext: number;
  remaining: number;
};

const POLICY_DEFINITIONS: Record<RateLimitPolicyName, PolicyDefinition> = {
  authBootstrap: {
    // A single legitimate sign-in/bootstrap fans out into several calls to these
    // endpoints (set-token, user create/lookup, wallet-link update + retries),
    // and a user may sign in, sign out, and retry within the same minute. The
    // client now deduplicates set-token, but we keep headroom here so a normal
    // bootstrap (and rapid re-tests) never trips the limiter, while still
    // capping abusive bursts from a single IP.
    points: 30,
    duration: 60,
    keyMode: "ip",
  },
  authLoginCheck: {
    // Unauthenticated login-only existence check. Keyed by IP and kept stricter
    // than the bootstrap rules: it reveals account existence by design, so this
    // is the throttle against email-enumeration abuse from a single source.
    points: 10,
    duration: 60,
    keyMode: "ip",
  },
  authEmailProbe: {
    // Per-email throttle for the existence pre-check, layered on top of the
    // per-IP authLoginCheck limit. Caps repeated probing of a single address
    // even when the caller rotates source IPs. The key is supplied explicitly
    // (a hash of the email), so keyMode is unused for this policy.
    points: 5,
    duration: 60,
    keyMode: "ip",
  },
  general: {
    points: 100,
    duration: 60,
    keyMode: "hybrid",
  },
  sensitiveWrite: {
    points: 20,
    duration: 60,
    keyMode: "hybrid",
  },
  abuseProne: {
    points: 5,
    duration: 60,
    keyMode: "hybrid",
  },
  flagToggle: {
    points: 3,
    duration: 24 * 60 * 60,
    keyMode: "hybrid",
  },
};

const ABUSE_PRONE_PATHS = new Set([
  "/api/evaluation/submit",
  "/api/hyperlogue/join",
  "/api/report",
  "/api/support/tickets",
  "/api/upload-image",
]);

const AUTH_BOOTSTRAP_RULES = new Set([
  "POST:/api/auth/set-token",
  "POST:/api/user",
]);

// Unauthenticated login-only existence check (the login gate's pre-code check).
const AUTH_LOGIN_CHECK_RULES = new Set(["POST:/api/auth/login-check"]);

// GET stays on the general limit
const ABUSE_PRONE_RULES = new Set([
  "POST:/api/hyperlogue/flag",
  "DELETE:/api/hyperlogue/flag",
]);

const WRITE_METHODS = new Set(["DELETE", "PATCH", "POST", "PUT"]);

const RATE_LIMIT_FAILURE_LOG_PREFIX = "[rate-limit]";
const UNKNOWN_IP_FALLBACK = "unknown";

const globalForRateLimit = globalThis as typeof globalThis & {
  rateLimitRedisClient?: ReturnType<typeof createClient>;
  rateLimitRedisClientPromise?: Promise<ReturnType<typeof createClient> | null>;
  rateLimiters?: Map<RateLimitPolicyName, RateLimiterRedis>;
  rateLimitMemoryLimiters?: Map<RateLimitPolicyName, RateLimiterMemory>;
  rateLimitConfigWarningShown?: boolean;
  rateLimitDegradedWarningShown?: boolean;
};

function getClientIp(request: Request): string {
  // x-forwarded-for is "client, proxy1, proxy2, ...". Each trusted proxy appends
  // the address it received the connection from, so the rightmost entries are
  // added by infrastructure we control and cannot be spoofed, while the leftmost
  // entries are attacker-controllable. With N trusted proxies the genuine client
  // IP sits at index (length - N). Picking that entry (rather than the spoofable
  // leftmost value) prevents clients from forging their rate-limit key.
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const parts = forwardedFor
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);

    if (parts.length > 0) {
      const trustedProxies = Math.max(env.RATE_LIMIT_TRUSTED_PROXIES, 1);
      const index = Math.max(parts.length - trustedProxies, 0);
      const candidate = parts[index];
      if (candidate) {
        return candidate;
      }
    }
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) {
    return realIp;
  }

  return UNKNOWN_IP_FALLBACK;
}

async function getAuthenticatedUserId(): Promise<string | undefined> {
  const token = (await cookies()).get("privy-token")?.value;
  if (!token) {
    return undefined;
  }

  try {
    const payload = await decrypt(token);
    return typeof payload.sub === "string" ? payload.sub : undefined;
  } catch {
    return undefined;
  }
}

function getRateLimitKey(
  policy: PolicyDefinition,
  request: Request,
  userId?: string
): string {
  if (policy.keyMode === "hybrid" && userId) {
    return `user:${userId}`;
  }

  return `ip:${getClientIp(request)}`;
}

function getPolicyName(pathname: string, method: string): RateLimitPolicyName | null {
  if (pathname.startsWith("/api/cron")) {
    return null;
  }

  const normalizedMethod = method.toUpperCase();
  const routeKey = `${normalizedMethod}:${pathname}`;

  if (AUTH_LOGIN_CHECK_RULES.has(routeKey)) {
    return "authLoginCheck";
  }

  if (AUTH_BOOTSTRAP_RULES.has(routeKey)) {
    return "authBootstrap";
  }

  if (ABUSE_PRONE_PATHS.has(pathname) || ABUSE_PRONE_RULES.has(routeKey)) {
    return "abuseProne";
  }

  if (WRITE_METHODS.has(normalizedMethod)) {
    return "sensitiveWrite";
  }

  return "general";
}

async function getRedisClient() {
  if (!env.REDIS_URL) {
    if (!globalForRateLimit.rateLimitConfigWarningShown) {
      console.warn(
        `${RATE_LIMIT_FAILURE_LOG_PREFIX} REDIS_URL is not configured; rate limiting is disabled`
      );
      globalForRateLimit.rateLimitConfigWarningShown = true;
    }
    return null;
  }

  if (globalForRateLimit.rateLimitRedisClient?.isOpen) {
    return globalForRateLimit.rateLimitRedisClient;
  }

  if (!globalForRateLimit.rateLimitRedisClientPromise) {
    globalForRateLimit.rateLimitRedisClientPromise = (async () => {
      const client = createClient({
        url: env.REDIS_URL,
        socket: {
          connectTimeout: 5_000,
          reconnectStrategy: (retries: number) => Math.min(retries * 100, 2_000),
        },
      });

      client.on("error", (error: unknown) => {
        console.error(`${RATE_LIMIT_FAILURE_LOG_PREFIX} redis client error`, error);
      });

      await client.connect();
      globalForRateLimit.rateLimitRedisClient = client;
      return client;
    })().catch(error => {
      console.error(`${RATE_LIMIT_FAILURE_LOG_PREFIX} redis connection failed`, error);
      globalForRateLimit.rateLimitRedisClientPromise = undefined;
      return null;
    });
  }

  return globalForRateLimit.rateLimitRedisClientPromise;
}

// Per-instance in-memory limiter used when Redis is unavailable. In development
// we skip limiting entirely (return null) to keep local testing frictionless.
// In production we must never silently disable rate limiting, so we fall back to
// an in-memory limiter. It is not shared across instances, but it caps abuse on
// each instance instead of failing open.
function getMemoryFallbackLimiter(
  policyName: RateLimitPolicyName
): RateLimiterMemory | null {
  if (process.env.NODE_ENV !== "production") {
    return null;
  }

  if (!globalForRateLimit.rateLimitDegradedWarningShown) {
    console.warn(
      `${RATE_LIMIT_FAILURE_LOG_PREFIX} Redis unavailable in production; falling back to per-instance in-memory rate limiting`
    );
    globalForRateLimit.rateLimitDegradedWarningShown = true;
  }

  globalForRateLimit.rateLimitMemoryLimiters ??= new Map();
  const existing = globalForRateLimit.rateLimitMemoryLimiters.get(policyName);
  if (existing) {
    return existing;
  }

  const policy = POLICY_DEFINITIONS[policyName];
  const limiter = new RateLimiterMemory({
    keyPrefix: `rate-limit-memory:${policyName}`,
    points: policy.points,
    duration: policy.duration,
  });
  globalForRateLimit.rateLimitMemoryLimiters.set(policyName, limiter);
  return limiter;
}

async function getRateLimiter(policyName: RateLimitPolicyName) {
  const redisClient = await getRedisClient();
  if (!redisClient) {
    return getMemoryFallbackLimiter(policyName);
  }

  globalForRateLimit.rateLimiters ??= new Map();

  const existingLimiter = globalForRateLimit.rateLimiters.get(policyName);
  if (existingLimiter) {
    return existingLimiter;
  }

  const policy = POLICY_DEFINITIONS[policyName];
  const limiter = new RateLimiterRedis({
    storeClient: redisClient,
    keyPrefix: `rate-limit:${policyName}`,
    points: policy.points,
    duration: policy.duration,
    insuranceLimiter: new RateLimiterMemory({
      keyPrefix: `rate-limit-memory:${policyName}`,
      points: policy.points,
      duration: policy.duration,
    }),
  });

  globalForRateLimit.rateLimiters.set(policyName, limiter);
  return limiter;
}

function setRateLimitHeaders(response: Response, policyName: RateLimitPolicyName, outcome: RateLimitOutcome) {
  const policy = POLICY_DEFINITIONS[policyName];
  response.headers.set("X-RateLimit-Limit", String(policy.points));
  response.headers.set("X-RateLimit-Remaining", String(Math.max(outcome.remaining, 0)));
  response.headers.set(
    "X-RateLimit-Reset",
    String(Math.ceil((Date.now() + Math.max(outcome.msBeforeNext, 0)) / 1000))
  );
}

function createRateLimitExceededResponse(
  policyName: RateLimitPolicyName,
  outcome: RateLimitOutcome
) {
  const retryAfterSeconds = Math.max(1, Math.ceil(outcome.msBeforeNext / 1000));
  const response = NextResponse.json(
    {
      error: "Too Many Requests",
      message: "Rate limit exceeded. Please try again later.",
      retryAfterSeconds,
    },
    { status: 429 }
  );

  response.headers.set("Retry-After", String(retryAfterSeconds));
  setRateLimitHeaders(response, policyName, outcome);
  return response;
}

async function consumeForKey(
  policyName: RateLimitPolicyName,
  key: string
): Promise<{ outcome?: RateLimitOutcome; response?: Response }> {
  try {
    const limiter = await getRateLimiter(policyName);
    if (!limiter) {
      return {};
    }

    const policy = POLICY_DEFINITIONS[policyName];
    const result = await limiter.consume(key, 1);
    return {
      outcome: {
        limit: policy.points,
        remaining: result.remainingPoints ?? Math.max(policy.points - 1, 0),
        msBeforeNext: result.msBeforeNext ?? policy.duration * 1000,
      },
    };
  } catch (error: unknown) {
    const rejection = error as {
      msBeforeNext?: number;
      remainingPoints?: number;
    };

    if (typeof rejection?.msBeforeNext === "number") {
      const policy = POLICY_DEFINITIONS[policyName];
      return {
        response: createRateLimitExceededResponse(policyName, {
          limit: policy.points,
          remaining: rejection.remainingPoints ?? 0,
          msBeforeNext: rejection.msBeforeNext,
        }),
      };
    }

    console.error(`${RATE_LIMIT_FAILURE_LOG_PREFIX} failed to consume limit`, error);
    return {};
  }
}

async function consumeRateLimit(
  request: Request,
  policyName: RateLimitPolicyName
): Promise<{ outcome?: RateLimitOutcome; response?: Response }> {
  const policy = POLICY_DEFINITIONS[policyName];
  const userId = await getAuthenticatedUserId();
  const key = getRateLimitKey(policy, request, userId);
  return consumeForKey(policyName, key);
}

/**
 * Throttles the email-existence pre-check by email address, independent of the
 * per-IP limit applied by withRateLimit. Returns a 429 response when the email
 * has been probed too often, or null when the request may proceed. The email is
 * hashed so the rate-limit key never stores a plaintext address.
 */
export async function enforceEmailRateLimit(
  email: string
): Promise<Response | null> {
  const normalized = email.trim().toLowerCase();
  const hash = createHash("sha256").update(normalized).digest("hex");
  const { response } = await consumeForKey("authEmailProbe", `email:${hash}`);
  return response ?? null;
}

export async function enforceFlagToggleLimit(
  userId: string,
  contentKey: string
): Promise<Response | null> {
  const { response } = await consumeForKey("flagToggle", `user:${userId}:${contentKey}`);
  return response ?? null;
}

export function withRateLimit<
  TRequest extends Request,
  TArgs extends unknown[],
  TResponse extends Response,
>(
  handler: RouteHandler<TRequest, TArgs, TResponse>
): RouteHandler<TRequest, TArgs, TResponse | Response> {
  return async function rateLimitedHandler(request: TRequest, ...args: TArgs) {
    const pathname = new URL(request.url).pathname;
    const policyName = getPolicyName(pathname, request.method);

    if (!policyName) {
      return handler(request, ...args);
    }

    const rateLimit = await consumeRateLimit(request, policyName);
    if (rateLimit.response) {
      return rateLimit.response;
    }

    const response = await handler(request, ...args);
    if (rateLimit.outcome) {
      setRateLimitHeaders(response, policyName, rateLimit.outcome);
    }

    return response;
  };
}
