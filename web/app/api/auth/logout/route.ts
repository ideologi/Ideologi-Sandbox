import { NextResponse } from "next/server";

/**
 * POST /api/auth/logout
 *
 * Clears the server-side authentication cookies. The client cannot delete the
 * httpOnly `privy-token` cookie via document.cookie, so without this endpoint a
 * logged-out session's token lingered server-side until it expired (middleware
 * and server components would still treat it as valid). Calling this on logout
 * guarantees the server session is torn down immediately.
 *
 * This only clears cookies, so it requires no auth and no CSRF token (a forced
 * logout is harmless); it is in the CSRF exempt list so it always succeeds.
 */
export async function POST() {
  const response = NextResponse.json({ success: true });

  const secure = process.env.NODE_ENV === "production";

  response.cookies.set({
    name: "privy-token",
    value: "",
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure,
    expires: new Date(0),
    maxAge: 0,
  });

  response.cookies.set({
    name: "token-needs-refresh",
    value: "",
    path: "/",
    httpOnly: false,
    sameSite: "lax",
    secure,
    expires: new Date(0),
    maxAge: 0,
  });

  return response;
}
