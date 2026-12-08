import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { decrypt } from "./app/lib/session";
import { isProtectedRoute } from "./app/lib/auth/route-access";
import { env } from "./env.js";

// CSRF Configuration (inline for Edge Runtime compatibility)
const CSRF_TOKEN_LENGTH = 32;
const CSRF_COOKIE_NAME = "csrf-token";
const CSRF_HEADER_NAME = "x-csrf-token";

/**
 * Generates a cryptographically secure random CSRF token
 * Uses Web Crypto API for Edge Runtime compatibility
 */
function generateCsrfToken(): string {
  const array = new Uint8Array(CSRF_TOKEN_LENGTH);
  crypto.getRandomValues(array);
  return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * Constant-time string comparison to prevent timing attacks
 */
function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false;
  }

  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }

  return result === 0;
}

/**
 * Sets the CSRF token cookie in the response
 */
function setCsrfCookie(response: NextResponse, token: string): NextResponse {
  response.cookies.set({
    name: CSRF_COOKIE_NAME,
    value: token,
    httpOnly: false, // Must be accessible to JavaScript for reading
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24, // 24 hours
  });
  return response;
}

/**
 * Validates CSRF token from request (Edge Runtime compatible)
 */
function validateCsrfToken(request: NextRequest): boolean {
  const cookieToken = request.cookies.get(CSRF_COOKIE_NAME)?.value;
  const headerToken = request.headers.get(CSRF_HEADER_NAME);

  if (!cookieToken || !headerToken) {
    return false;
  }

  return timingSafeEqual(cookieToken, headerToken);
}

/**
 * Checks if a request method requires CSRF protection
 */
function requiresCsrfProtection(method: string): boolean {
  return ["POST", "PUT", "DELETE", "PATCH"].includes(method.toUpperCase());
}

/**
 * Returns a 403 Forbidden response for CSRF validation failures
 */
function csrfErrorResponse(): NextResponse {
  return NextResponse.json(
    {
      error: "CSRF token validation failed",
      message: "Invalid or missing CSRF token. Please refresh and try again."
    },
    { status: 403 }
  );
}

// Route protection (public vs protected) is defined in app/lib/auth/route-access.ts.

// Content Security Policy Configuration
const CSP_CONFIG = {
  defaultSrc: ["'self'"],

  scriptSrc: [
    "'self'",
    "'unsafe-inline'",
    "'unsafe-eval'",
    "'wasm-unsafe-eval'",
    "https://cdn.jsdelivr.net",
    "https://esm.sh",
    // Privy
    "https://auth.privy.io",
    "https://api.privy.io",
    "https://privy.io",
    "https://*.privy.io",
    // WalletConnect
    "https://verify.walletconnect.com",
    "https://verify.walletconnect.org",
    "https://walletconnect.com",
    "https://*.walletconnect.com",
    "https://walletconnect.org",
    "https://*.walletconnect.org",
    // CAPTCHA engines (Privy can use either Cloudflare Turnstile or hCaptcha)
    "https://challenges.cloudflare.com",
    "https://hcaptcha.com",
    "https://*.hcaptcha.com",
    // MoonPay fiat on-ramp widget
    "https://*.moonpay.com",
  ],

  workerSrc: [
    "'self'",
    "blob:",
  ],

  styleSrc: [
    "'self'",
    "'unsafe-inline'",
    "https://fonts.googleapis.com",
    "https://use.typekit.net",
    "https://p.typekit.net",
    "https://*.hcaptcha.com",
  ],

  fontSrc: [
    "'self'",
    "https://fonts.gstatic.com",
    "https://use.typekit.net",
    "https://p.typekit.net",
    "data:",
  ],

  imgSrc: [
    "'self'",
    "data:",
    "https:",
    "blob:",
  ],

  connectSrc: [
    "'self'",
    // Privy - bare domain + wildcard
    "https://privy.io",
    "https://*.privy.io",
    "https://auth.privy.io",
    "https://api.privy.io",
    "https://privy.systems",
    "https://*.privy.systems",
    // WalletConnect - bare domain + wildcard for both http and wss
    "https://walletconnect.com",
    "https://*.walletconnect.com",
    "https://walletconnect.org",
    "https://*.walletconnect.org",
    "wss://walletconnect.com",
    "wss://*.walletconnect.com",
    "wss://walletconnect.org",
    "wss://*.walletconnect.org",
    "https://verify.walletconnect.com",
    "https://verify.walletconnect.org",
    "https://relay.walletconnect.com",
    "wss://relay.walletconnect.com",
    // Wallets
    "https://coinbase.com",
    "https://*.coinbase.com",
    // Smart wallet (ZeroDev bundler)
    "https://*.zerodev.app",
    // RPC Providers
    "https://mainnet.infura.io",
    "https://*.infura.io",
    "https://cloudflare-eth.com",
    "https://*.g.alchemy.com",
    "https://*.alchemy.com",
    // CAPTCHA engines
    "https://challenges.cloudflare.com",
    "https://hcaptcha.com",
    "https://*.hcaptcha.com",
    // MoonPay fiat on-ramp
    "https://*.moonpay.com",
    // Error monitoring (Sentry, incl. region-specific ingest hosts)
    "https://*.sentry.io",
    "https://*.ingest.sentry.io",
    "https://*.ingest.de.sentry.io",
    // Storage
    "https://s3.amazonaws.com",
    "https://*.s3.amazonaws.com",
    env.NEXT_PUBLIC_R2_BUCKET_URL,
    // Railway services
    env.RAILWAY_CRON_URL,
  ],

  frameSrc: [
    "'self'",
    "https://verify.walletconnect.com",
    "https://verify.walletconnect.org",
    "https://auth.privy.io",
    "https://privy.io",
    "https://*.privy.io",
    // CAPTCHA engines
    "https://challenges.cloudflare.com",
    "https://hcaptcha.com",
    "https://*.hcaptcha.com",
    // MoonPay widget iframe
    "https://*.moonpay.com",
  ],

  objectSrc: ["'none'"],
  baseUri: ["'self'"],
  formAction: ["'self'"],
  frameAncestors: ["'none'"],
};

// Build CSP string from configuration
function buildCSP(enforce: boolean): string {
  const directives = [
    `default-src ${CSP_CONFIG.defaultSrc.join(" ")}`,
    `script-src ${CSP_CONFIG.scriptSrc.join(" ")}`,
    `worker-src ${CSP_CONFIG.workerSrc.join(" ")}`,
    `style-src ${CSP_CONFIG.styleSrc.join(" ")}`,
    `font-src ${CSP_CONFIG.fontSrc.join(" ")}`,
    `img-src ${CSP_CONFIG.imgSrc.join(" ")}`,
    `connect-src ${CSP_CONFIG.connectSrc.join(" ")}`,
    `frame-src ${CSP_CONFIG.frameSrc.join(" ")}`,
    `object-src ${CSP_CONFIG.objectSrc.join(" ")}`,
    `base-uri ${CSP_CONFIG.baseUri.join(" ")}`,
    `form-action ${CSP_CONFIG.formAction.join(" ")}`,
    `frame-ancestors ${CSP_CONFIG.frameAncestors.join(" ")}`,
  ];

  // upgrade-insecure-requests is ignored in a report-only policy, so only emit
  // it when enforcing, and only in production (localhost is served over http).
  if (enforce && process.env.NODE_ENV === "production") {
    directives.push("upgrade-insecure-requests");
  }

  return directives.join("; ") + ";";
}

// Helper function to add security headers to responses
function addSecurityHeaders(response: NextResponse) {
  // Security headers
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  // Note: X-XSS-Protection is intentionally omitted. The legacy auditor it
  // controlled is deprecated/removed in modern browsers and can introduce
  // vulnerabilities; Content-Security-Policy below is the real XSS defense.
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");

  // Content-Security-Policy. Rollout is controlled by CSP_MODE so a fresh policy
  // can be soaked in report-only mode (violations surface in the browser console
  // and Sentry) before being enforced. "off" disables it entirely.
  if (env.CSP_MODE !== "off") {
    const enforce = env.CSP_MODE === "enforce";
    const headerName = enforce
      ? "Content-Security-Policy"
      : "Content-Security-Policy-Report-Only";
    response.headers.set(headerName, buildCSP(enforce));
  }

  return response;
}

// Helper function to add CORS headers to API responses
function addCorsHeaders(response: NextResponse) {
  response.headers.set("Access-Control-Allow-Origin", "*");
  response.headers.set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, PATCH, OPTIONS");
  response.headers.set("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Requested-With");
  response.headers.set("Access-Control-Max-Age", "86400");

  return response;
}

// Re-added so flight responses don't share a cache key with document requests.
const RSC_HEADER = "RSC";
const NEXT_RSC_QUERY = "_rsc";

function redirectToHome(request: NextRequest, redirectPath?: string) {
  const target = new URL("/", request.url);

  if (redirectPath) {
    target.searchParams.set("redirect", redirectPath);
  }

  if (request.headers.get(RSC_HEADER) === "1") {
    target.searchParams.set(NEXT_RSC_QUERY, "1");
  }

  return addSecurityHeaders(NextResponse.redirect(target));
}

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const token = request.cookies.get("privy-token")?.value;

  // Handle OPTIONS requests for CORS preflight on API routes
  if (request.method === "OPTIONS" && pathname.startsWith("/api/")) {
    const response = new NextResponse(null, { status: 204 });
    addCorsHeaders(response);
    addSecurityHeaders(response);
    return response;
  }

  // Check if this is an API request
  const isApiRequest = pathname.startsWith("/api/");

  // Skip refresh-token API route to prevent infinite loops
  if (pathname === "/api/auth/refresh-token") {
    const response = NextResponse.next();
    addCorsHeaders(response);
    addSecurityHeaders(response);
    return response;
  }

  // CSRF Protection for API routes
  if (isApiRequest) {
    // Generate CSRF token if it doesn't exist
    let csrfToken = request.cookies.get(CSRF_COOKIE_NAME)?.value;

    if (!csrfToken) {
      csrfToken = generateCsrfToken();
    }

    // Validate CSRF for state-changing methods
    if (requiresCsrfProtection(request.method)) {
      // Skip CSRF validation for specific routes that don't need it
      const csrfExemptRoutes = [
        "/api/auth/set-token",  // Initial auth setup (no CSRF cookie yet at first call)
        "/api/auth/refresh-token",  // Token refresh
        "/api/auth/logout",  // Logout must always succeed (only clears cookies)
      ];

      // Prefix-based exempt routes (matches all sub-paths)
      const csrfExemptPrefixes = [
        "/api/cron",  // Cron jobs (server-to-server)
        "/api/webhooks",  // Third-party webhooks (server-to-server)
      ];

      const isExempt = csrfExemptRoutes.some(route => pathname === route) ||
        csrfExemptPrefixes.some(prefix => pathname.startsWith(prefix));

      if (!isExempt) {
        const isValid = validateCsrfToken(request);

        if (!isValid) {
          console.warn(`CSRF validation failed for ${request.method} ${pathname}`);
          const errorResponse = csrfErrorResponse();
          addCorsHeaders(errorResponse);
          addSecurityHeaders(errorResponse);
          return errorResponse;
        }
      }
    }

    // For validated requests or GET requests, set CSRF token in response
    const response = NextResponse.next();
    setCsrfCookie(response, csrfToken);
    addCorsHeaders(response);
    addSecurityHeaders(response);
    return response;
  }

  // Prevent redirect loops
  const isRedirectLoop = request.nextUrl.searchParams.has("redirect");

  // Check protected routes
  const routeIsProtected = isProtectedRoute(pathname);

  if (routeIsProtected) {
    // For all protected routes, check token validity
    if (!token) {
      // For API requests, let them through but signal refresh needed
      if (isApiRequest) {
        const response = NextResponse.next();
        response.headers.set('X-Token-Needs-Refresh', 'true');
        addCorsHeaders(response);
        addSecurityHeaders(response);
        return response;
      }

      // For page requests without token, send them to the public home page,
      // where the auth popup auto-opens. The redirect param is preserved so the
      // post-auth bootstrap returns the user to where they were headed.
      if (!isRedirectLoop) {
        return redirectToHome(request, pathname);
      }
      // Prevent redirect loops
      return redirectToHome(request);
    }

    try {
      // Try to validate the token
      await decrypt(token);
      const response = NextResponse.next();
      if (isApiRequest) {
        addCorsHeaders(response);
      }
      addSecurityHeaders(response);
      return response;
    } catch (error) {
      // Token is invalid or expired

      // For API requests, let them through but signal refresh needed
      if (isApiRequest) {
        const response = NextResponse.next();
        response.headers.set('X-Token-Needs-Refresh', 'true');
        addCorsHeaders(response);
        addSecurityHeaders(response);
        return response;
      }

      // For page requests with invalid token, send them to the home page where
      // the auth popup auto-opens, preserving the intended destination.
      const response = redirectToHome(request, pathname);

      // Clear the invalid token
      response.cookies.delete("privy-token");

      return response;
    }
  }

  // For all other requests, add appropriate headers and CSRF token
  const response = NextResponse.next();

  // Ensure CSRF token exists for all requests
  let csrfToken = request.cookies.get(CSRF_COOKIE_NAME)?.value;
  if (!csrfToken) {
    csrfToken = generateCsrfToken();
    setCsrfCookie(response, csrfToken);
  }

  if (isApiRequest) {
    addCorsHeaders(response);
  }
  addSecurityHeaders(response);
  return response;
}

export const config = {
  matcher: [
    "/", // Public landing page: CSP + security headers (no redirect logic)
    "/login",
    "/signup",
    "/legal/:path*", // Public legal pages: CSP + security headers (no auth gate)
    "/hyperlogues/:path*",
    "/profile/:path*",
    "/activity/:path*",
    "/community/:path*",
    "/assistance/:path*",
    "/admin/:path*", // Admin pages: CSP + security headers (gated separately)
    "/api/:path*", // Apply headers to all API routes
  ],
};
