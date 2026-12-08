import "server-only";

import { NextResponse } from "next/server";
import { z } from "zod";

import { enforceEmailRateLimit, withRateLimit } from "@/app/lib/server/rate-limit";
import { findPrivyUserByEmail } from "@/app/lib/server/privy";

const bodySchema = z.object({
  email: z.string().trim().email(),
});

/**
 * Email existence pre-check, used by BOTH auth modes BEFORE any one-time code is
 * sent: login rejects an unknown email ("no account, please sign up") and signup
 * rejects an already-registered email ("account exists, please log in"). This
 * intentionally reveals account existence, which is the point of the feature; it
 * is throttled both per-IP (authLoginCheck policy) and per-email
 * (enforceEmailRateLimit) to limit enumeration abuse, and OTP send/verify still
 * runs browser-to-Privy with Privy's own rate limiting + CAPTCHA.
 */
async function handler(request: Request): Promise<Response> {
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json(
      { status: "error", message: "Invalid request body" },
      { status: 400 }
    );
  }

  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { status: "error", message: "A valid email is required" },
      { status: 400 }
    );
  }

  // Per-email throttle on top of the per-IP limit from withRateLimit, so a
  // single address cannot be probed repeatedly across rotating source IPs.
  const emailRateLimited = await enforceEmailRateLimit(parsed.data.email);
  if (emailRateLimited) {
    return emailRateLimited;
  }

  const result = await findPrivyUserByEmail(parsed.data.email);

  if (result.status === "error") {
    console.error("[login-check] Privy email lookup error:", result.detail);
    return NextResponse.json({ status: "error" }, { status: 502 });
  }

  return NextResponse.json({ status: result.status });
}

export const POST = withRateLimit(handler);
