import "server-only";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

// CSRF Configuration
const CSRF_TOKEN_LENGTH = 32;
const CSRF_COOKIE_NAME = "csrf-token";
const CSRF_HEADER_NAME = "x-csrf-token";

/**
 * Generates a cryptographically secure random CSRF token
 * Uses Web Crypto API for Edge Runtime compatibility
 */
export function generateCsrfToken(): string {
  const array = new Uint8Array(CSRF_TOKEN_LENGTH);
  crypto.getRandomValues(array);
  return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * Gets the CSRF token from cookies (server-side)
 */
export async function getCsrfTokenFromCookie(): Promise<string | undefined> {
  const cookieStore = await cookies();
  return cookieStore.get(CSRF_COOKIE_NAME)?.value;
}

/**
 * Sets the CSRF token cookie in the response
 */
export function setCsrfCookie(response: NextResponse, token: string): NextResponse {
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
 * Validates CSRF token from request header against cookie value
 */
export async function validateCsrfToken(request: NextRequest): Promise<boolean> {
  const cookieStore = await cookies();
  const cookieToken = cookieStore.get(CSRF_COOKIE_NAME)?.value;
  const headerToken = request.headers.get(CSRF_HEADER_NAME);

  if (!cookieToken || !headerToken) {
    return false;
  }

  // Constant-time comparison to prevent timing attacks
  try {
    return timingSafeEqual(cookieToken, headerToken);
  } catch {
    return false;
  }
}

/**
 * Middleware helper to generate or retrieve CSRF token
 */
export async function ensureCsrfToken(request: NextRequest): Promise<{ token: string; isNew: boolean }> {
  const cookieStore = await cookies();
  let token = cookieStore.get(CSRF_COOKIE_NAME)?.value;
  let isNew = false;

  if (!token) {
    token = generateCsrfToken();
    isNew = true;
  }

  return { token, isNew };
}

/**
 * Returns a 403 Forbidden response for CSRF validation failures
 */
export function csrfErrorResponse(): NextResponse {
  return NextResponse.json(
    { 
      error: "CSRF token validation failed",
      message: "Invalid or missing CSRF token. Please refresh and try again."
    },
    { status: 403 }
  );
}

/**
 * Checks if a request method requires CSRF protection
 */
export function requiresCsrfProtection(method: string): boolean {
  return ["POST", "PUT", "DELETE", "PATCH"].includes(method.toUpperCase());
}

export { CSRF_COOKIE_NAME, CSRF_HEADER_NAME };
