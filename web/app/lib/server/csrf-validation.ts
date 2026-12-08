import "server-only";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";

const CSRF_COOKIE_NAME = "csrf-token";
const CSRF_HEADER_NAME = "x-csrf-token";

/**
 * Constant-time string comparison to prevent timing attacks
 * Edge Runtime compatible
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
 * Validates CSRF token for API route handlers
 * Use this in your POST, PUT, DELETE, PATCH route handlers
 *
 * @example
 * ```typescript
 * export async function POST(request: Request) {
 *   const csrfValid = await validateCsrfForRoute(request);
 *   if (!csrfValid) {
 *     return NextResponse.json(
 *       { error: "CSRF validation failed" },
 *       { status: 403 }
 *     );
 *   }
 *   // ... rest of your route logic
 * }
 * ```
 */
export async function validateCsrfForRoute(request: Request): Promise<boolean> {
  try {
    const cookieStore = await cookies();
    const cookieToken = cookieStore.get(CSRF_COOKIE_NAME)?.value;
    const headerToken = request.headers.get(CSRF_HEADER_NAME);

    if (!cookieToken || !headerToken) {
      console.warn("CSRF validation failed: Missing token in cookie or header");
      return false;
    }

    // Constant-time comparison to prevent timing attacks
    const isValid = timingSafeEqual(cookieToken, headerToken);

    if (!isValid) {
      console.warn("CSRF validation failed: Token mismatch");
    }

    return isValid;
  } catch (error) {
    console.error("CSRF validation error:", error);
    return false;
  }
}

/**
 * Returns a standard CSRF error response
 */
export function csrfErrorResponse(message?: string): NextResponse {
  return NextResponse.json(
    {
      error: "CSRF validation failed",
      message: message || "Invalid or missing CSRF token. Please refresh the page and try again.",
    },
    { status: 403 }
  );
}

/**
 * Wrapper function to validate CSRF and return error response if invalid
 * Returns null if valid, or NextResponse error if invalid
 *
 * @example
 * ```typescript
 * export async function POST(request: Request) {
 *   const csrfError = await checkCsrf(request);
 *   if (csrfError) return csrfError;
 *
 *   // ... rest of your route logic
 * }
 * ```
 */
export async function checkCsrf(request: Request): Promise<NextResponse | null> {
  const isValid = await validateCsrfForRoute(request);
  return isValid ? null : csrfErrorResponse();
}
