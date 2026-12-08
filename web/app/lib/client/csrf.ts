/**
 * Client-side CSRF token utilities
 * Use these functions to include CSRF tokens in your API requests
 */

const CSRF_COOKIE_NAME = "csrf-token";
const CSRF_HEADER_NAME = "x-csrf-token";

/**
 * Gets the CSRF token from cookies (client-side)
 */
export function getCsrfToken(): string | null {
  if (typeof document === "undefined") {
    return null;
  }

  const cookies = document.cookie.split(";");
  const csrfCookie = cookies.find((cookie) =>
    cookie.trim().startsWith(`${CSRF_COOKIE_NAME}=`)
  );

  if (!csrfCookie) {
    return null;
  }

  return csrfCookie.split("=")[1];
}

/**
 * Creates headers object with CSRF token included
 * Use this to add CSRF protection to your fetch requests
 * 
 * @example
 * ```typescript
 * const headers = getCsrfHeaders();
 * fetch('/api/some-endpoint', {
 *   method: 'POST',
 *   headers: {
 *     ...headers,
 *     'Content-Type': 'application/json',
 *   },
 *   body: JSON.stringify(data),
 * });
 * ```
 */
export function getCsrfHeaders(): Record<string, string> {
  const token = getCsrfToken();
  if (!token) {
    console.warn("CSRF token not found. Request may be rejected.");
    return {};
  }

  return {
    [CSRF_HEADER_NAME]: token,
  };
}

/**
 * Enhanced fetch wrapper that automatically includes CSRF token
 * 
 * @example
 * ```typescript
 * const response = await fetchWithCsrf('/api/some-endpoint', {
 *   method: 'POST',
 *   body: JSON.stringify(data),
 * });
 * ```
 */
export async function fetchWithCsrf(
  url: string,
  options: RequestInit = {}
): Promise<Response> {
  const csrfHeaders = getCsrfHeaders();
  
  const mergedOptions: RequestInit = {
    ...options,
    headers: {
      ...csrfHeaders,
      ...options.headers,
    },
  };

  return fetch(url, mergedOptions);
}

/**
 * Checks if CSRF token exists
 * Useful for debugging or conditional logic
 */
export function hasCsrfToken(): boolean {
  return getCsrfToken() !== null;
}

export { CSRF_COOKIE_NAME, CSRF_HEADER_NAME };
