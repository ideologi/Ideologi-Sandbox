import { getCsrfHeaders } from "@/app/lib/client/csrf";

/**
 * Deduplicated client helper for establishing the server-side session cookie.
 *
 * Several independent places legitimately want to push the Privy access token to
 * `POST /api/auth/set-token` around the same moment: the post-auth bootstrap, the
 * "refresh token on load" effect (which can run in more than one mounted
 * `usePostAuthBootstrap` consumer), and the global fetch interceptor's silent
 * refresh. Firing all of those as separate requests bursts through the
 * `authBootstrap` rate limit and breaks the bootstrap with a 429.
 *
 * This collapses that burst:
 *  - concurrent calls for the same token share a single in-flight request, and
 *  - a successful set is remembered briefly so immediate duplicate calls for the
 *    same token skip the network entirely.
 *
 * A different token (e.g. after a genuine refresh) always posts, so refresh and
 * re-login are never masked. `set-token` is idempotent (it only writes the
 * httpOnly session cookie from the supplied, server-verified token), so
 * deduplicating identical calls is safe. Module state is per-tab and is reset by
 * the hard reload that logout performs.
 */
const SUCCESS_TTL_MS = 10_000;

let inFlight: { token: string; promise: Promise<boolean> } | null = null;
let lastSuccess: { token: string; at: number } | null = null;

export async function postServerToken(token: string): Promise<boolean> {
  if (!token) {
    return false;
  }

  const now = Date.now();
  if (
    lastSuccess &&
    lastSuccess.token === token &&
    now - lastSuccess.at < SUCCESS_TTL_MS
  ) {
    return true;
  }

  if (inFlight && inFlight.token === token) {
    return inFlight.promise;
  }

  const promise = (async () => {
    try {
      const response = await fetch("/api/auth/set-token", {
        method: "POST",
        headers: {
          ...getCsrfHeaders(),
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
        credentials: "same-origin",
        body: JSON.stringify({ token }),
      });

      if (response.ok) {
        lastSuccess = { token, at: Date.now() };
        return true;
      }

      // Do not cache failures; a later attempt (e.g. after the rate-limit
      // window resets) must be allowed to retry.
      return false;
    } catch (error) {
      console.error("[set-server-token] Failed to post token:", error);
      return false;
    } finally {
      if (inFlight && inFlight.token === token) {
        inFlight = null;
      }
    }
  })();

  inFlight = { token, promise };
  return promise;
}
