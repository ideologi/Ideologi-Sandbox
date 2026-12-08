import { NextResponse } from "next/server";
import { withRateLimit } from "@/app/lib/server/rate-limit";
import { decrypt } from "@/app/lib/session";

/**
 * POST /api/auth/set-token
 *
 * Accepts a freshly obtained Privy access token from the client and sets it as an
 * httpOnly cookie so server-side middleware and API routes can read it on subsequent requests.
 *
 * Expected JSON body:
 *   { "token": "<access-token>", "maxAgeSeconds": 604800 } // maxAgeSeconds optional
 *
 * Security notes:
 * - The cookie is httpOnly and SameSite=lax to make it available to server-side code
 *   while preventing easy access from third-party contexts.
 * - `secure` is enabled in production.
 *
 * Returns:
 *   200 { success: true }
 *   400 { error: "Missing or invalid token" } when input is invalid
 *   500 { error: "Failed to set token" } on server errors
 */
export const POST = withRateLimit(async function POST(request: Request) {
  try {
    const contentType = request.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
      return NextResponse.json({ error: "Expected application/json" }, { status: 400 });
    }

    const body = await request.json().catch(() => null);
    if (!body) {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const token = body?.token;

    if (!token || typeof token !== "string") {
      return NextResponse.json({ error: "Missing or invalid token" }, { status: 400 });
    }

    // Verify the token before persisting it. Storing an unverified string would
    // let a caller seed the cookie with arbitrary/forged data; decrypt() checks
    // the Privy signature, issuer, audience, and expiry.
    let payload;
    try {
      payload = await decrypt(token);
    } catch {
      return NextResponse.json({ error: "Invalid token" }, { status: 401 });
    }

    // Align the cookie lifetime to the token's own expiry so the cookie never
    // outlives the credential it carries. Fall back to a bounded default if the
    // token has no exp claim. Cap at one week regardless.
    const ONE_WEEK_SECONDS = 60 * 60 * 24 * 7;
    const nowSeconds = Math.floor(Date.now() / 1000);
    const secondsUntilExpiry =
      typeof payload.exp === "number" ? payload.exp - nowSeconds : null;

    if (secondsUntilExpiry !== null && secondsUntilExpiry <= 0) {
      return NextResponse.json({ error: "Invalid token" }, { status: 401 });
    }

    const requestedMaxAge =
      typeof body?.maxAgeSeconds === "number" && body.maxAgeSeconds > 0
        ? Math.floor(body.maxAgeSeconds)
        : ONE_WEEK_SECONDS;

    const maxAgeSeconds = Math.min(
      requestedMaxAge,
      secondsUntilExpiry ?? requestedMaxAge,
      ONE_WEEK_SECONDS
    );

    const response = NextResponse.json({ success: true });

    // Set httpOnly cookie so server (middleware / API routes) can read it
    response.cookies.set({
      name: "privy-token",
      value: token,
      httpOnly: true,
      path: "/",
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: maxAgeSeconds,
    });

    // Remove any client-visible refresh flag so we don't immediately re-trigger refresh logic
    response.cookies.set({
      name: "token-needs-refresh",
      value: "",
      path: "/",
      httpOnly: false,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      expires: new Date(0),
    });

    return response;
  } catch (error) {
    console.error("/api/auth/set-token error:", error);
    return NextResponse.json({ error: "Failed to set token" }, { status: 500 });
  }
});
