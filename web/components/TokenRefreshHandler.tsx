"use client";

import { useEffect, useCallback, useRef } from "react";
import { usePrivy } from "@privy-io/react-auth";
import { postServerToken } from "@/app/lib/client/set-server-token";

/**
 * TokenRefreshHandler
 *
 * Responsibilities (concise):
 * - Install a fetch interceptor as early as possible (immediately on mount) so it can observe
 *   API responses (401 / X-Token-Needs-Refresh) even if the Privy SDK is still initializing.
 * - When an auth error is detected:
 *   - Wait briefly for the Privy SDK to become ready (configurable timeout).
 *   - Attempt a silent refresh (getAccessToken) and POST the token to /api/auth/set-token so the server
 *     sets the httpOnly cookie.
 *   - If silent refresh succeeds, retry the original request once.
 *   - If silent refresh fails, fall back to a full refresh flow (interactive login or full reload).
 *
 * Why: this prevents lost-in-time races where an API call fails because the access cookie expired
 * and the client-side refresh logic hasn't been installed or isn't ready yet.
 *
 * Notes:
 * - We return the original response unchanged unless we successfully retry.
 * - We avoid infinite retry loops with a custom request header `x-refresh-retry`.
 * - We log verbosely to the console to make debugging easier.
 */

export default function TokenRefreshHandler() {
  const { login, getAccessToken, ready, authenticated } = usePrivy();

  // Mutable refs for state that needs to be accessed inside the fetch wrapper
  const isRefreshingRef = useRef(false);
  const originalFetchRef = useRef<typeof window.fetch | null>(null);
  const readyRef = useRef<boolean>(false);
  const authenticatedRef = useRef<boolean>(false);

  // keep readyRef up-to-date
  useEffect(() => {
    readyRef.current = !!ready;
  }, [ready]);

  // keep authenticatedRef up-to-date. A logged-out visitor legitimately
  // receives 401s on public pages (e.g. /api/user, /api/notifications); we use
  // this to avoid starting a refresh or popping the interactive Privy modal for
  // them.
  useEffect(() => {
    authenticatedRef.current = !!authenticated;
  }, [authenticated]);

  const clearRefreshCookie = () => {
    try {
      document.cookie = "token-needs-refresh=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
    } catch (e) {
      console.debug("[TokenRefreshHandler] Failed clearing refresh cookie", e);
    }
  };

  // Delegated to the shared, deduplicated helper so an interceptor-driven
  // refresh shares a single set-token request with the post-auth bootstrap
  // instead of adding to the authBootstrap rate-limit burst.
  const postTokenToServer = async (token: string) => {
    const ok = await postServerToken(token);
    if (!ok) {
      console.warn("[TokenRefreshHandler] /api/auth/set-token failed");
    }
    return ok;
  };

  // Wait helper: wait until the privy ready flag becomes true, but only up to `timeoutMs`.
  // polls every `intervalMs`.
  const waitForPrivyReady = async (timeoutMs = 4000, intervalMs = 200): Promise<boolean> => {
    const start = Date.now();
    if (readyRef.current) return true;
    return new Promise((resolve) => {
      const tick = () => {
        if (readyRef.current) {
          resolve(true);
          return;
        }
        if (Date.now() - start >= timeoutMs) {
          resolve(false);
          return;
        }
        setTimeout(tick, intervalMs);
      };
      tick();
    });
  };

  // Silent refresh that persists token to server without reloading the page.
  // Returns true if successful.
  const silentRefreshAndPersist = useCallback(async (): Promise<boolean> => {
    if (isRefreshingRef.current) {
      console.debug("[TokenRefreshHandler] silentRefresh skipped: already refreshing");
      return false;
    }

    isRefreshingRef.current = true;
    try {
      // Wait for privy readiness briefly; many race conditions come from calling getAccessToken too early.
      const readySoon = await waitForPrivyReady(4000, 200);
      if (!readySoon) {
        console.warn("[TokenRefreshHandler] Privy not ready within timeout; aborting silent refresh");
        return false;
      }

      // console.log("[TokenRefreshHandler] Attempting silent getAccessToken()");
      const token = await getAccessToken();

      if (!token) {
        console.warn("[TokenRefreshHandler] getAccessToken returned falsy token");
        return false;
      }

      const posted = await postTokenToServer(token);
      if (!posted) {
        console.warn("[TokenRefreshHandler] Posting token to server failed");
        return false;
      }

      clearRefreshCookie();
      // console.log("[TokenRefreshHandler] Silent refresh succeeded and token persisted to server");
      return true;
    } catch (err) {
      console.error("[TokenRefreshHandler] silentRefreshAndPersist error:", err);
      return false;
    } finally {
      isRefreshingRef.current = false;
    }
  }, [getAccessToken]);

  // Full refresh flow: getAccessToken -> persist to server -> full reload (so SSR/middleware sees cookie)
  const fullRefreshAndReload = useCallback(async () => {
    if (isRefreshingRef.current) {
      console.debug("[TokenRefreshHandler] fullRefresh skipped: already refreshing");
      return;
    }
    isRefreshingRef.current = true;
    try {
      const readySoon = await waitForPrivyReady(4000, 200);
      if (!readySoon) {
        console.warn("[TokenRefreshHandler] Privy not ready for full refresh; invoking login()");
        login();
        return;
      }

      // Privy is ready and there is no session to refresh, so this is not an
      // authenticated user with a stale cookie — it's a visitor with no session.
      // Clear the refresh marker and stop; do not pop the Privy login modal.
      if (!authenticatedRef.current) {
        clearRefreshCookie();
        return;
      }

      // console.log("[TokenRefreshHandler] Attempting getAccessToken() for full refresh");
      const token = await getAccessToken();
      if (!token) {
        console.warn("[TokenRefreshHandler] No token from getAccessToken() during full refresh; invoking login()");
        login();
        return;
      }

      const posted = await postTokenToServer(token);
      if (!posted) {
        console.warn("[TokenRefreshHandler] Failed to persist token to server during full refresh; invoking login()");
        login();
        return;
      }

      clearRefreshCookie();
      // console.log("[TokenRefreshHandler] Token persisted; performing full reload so server sees cookie");
      // Use replace to avoid polluting history
      window.location.replace(window.location.href);
    } catch (err) {
      console.error("[TokenRefreshHandler] fullRefreshAndReload error:", err);
      login();
    } finally {
      isRefreshingRef.current = false;
    }
  }, [getAccessToken, login]);

  // Install fetch interceptor immediately on mount (no ready gating) so it can catch early requests
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (originalFetchRef.current) {
      // already installed
      return;
    }

    // console.log("[TokenRefreshHandler] Installing fetch interceptor");

    const original = window.fetch.bind(window);
    originalFetchRef.current = original;

    // wrapper function
    window.fetch = async function (input: RequestInfo | URL, init?: RequestInit) {
      // Normalize the URL across all fetch input types. Next.js RSC prefetch
      // passes a URL object (which has .href, not .url); Request has .url; and a
      // plain string is itself the URL. Missing this caused `url.startsWith` to
      // throw on URL inputs, which broke every RSC prefetch and forced full-page
      // navigation fallbacks.
      const url =
        typeof input === "string"
          ? input
          : input instanceof URL
            ? input.href
            : typeof (input as Request)?.url === "string"
              ? (input as Request).url
              : "";

      // Only intercept our own API calls; skip external services (Privy, etc.)
      const isOwnRequest =
        url.startsWith("/") || url.startsWith(window.location.origin);
      if (!isOwnRequest) {
        return original(input, init);
      }

      try {
        const response = await original(input, init);

        // If the server explicitly signaled refresh, prefer that route
        const headerVal = response.headers?.get?.("X-Token-Needs-Refresh");
        const isAuthStatus = response.status === 401 || response.status === 403;

        // A 401/403 means two different things, and the status code alone can't
        // tell them apart:
        //   - authenticated user, expired server cookie -> silently refresh & retry
        //   - no Privy session at all -> expected (e.g. a logged-out visitor
        //     hitting a protected API like /api/user on a public page); must NOT
        //     refresh or open the login modal
        // So we branch on Privy's `authenticated` flag, not on the 401 itself.
        // When Privy is ready and reports no session, pass the response straight
        // through and leave the visitor alone.
        if (
          (headerVal === "true" || isAuthStatus) &&
          readyRef.current &&
          !authenticatedRef.current
        ) {
          return response;
        }

        if (headerVal === "true") {
          // console.log("[TokenRefreshHandler] Fetch response had X-Token-Needs-Refresh header:", url);
          // Mark client-visible cookie for other listeners/tabs
          try {
            document.cookie = "token-needs-refresh=true; path=/";
          } catch (e) {
            console.debug("[TokenRefreshHandler] Could not set cookie:", e);
          }
          // Attempt silent refresh + retry if possible, otherwise full refresh
          const initHeaders = (init && init.headers) ? new Headers(init.headers as HeadersInit) : new Headers();
          const alreadyRetried = initHeaders.get("x-refresh-retry") === "1";

          if (!alreadyRetried) {
            const ok = await silentRefreshAndPersist();
            if (ok) {
              initHeaders.set("x-refresh-retry", "1");
              const retryInit = { ...(init || {}), headers: initHeaders };
              try {
                const retryResp = await original(input, retryInit);
                return retryResp;
              } catch (retryErr) {
                console.error("[TokenRefreshHandler] Retry failed after silent refresh:", retryErr);
                // fall through to triggering full flow
              }
            }
          }

          // If silent refresh/ retry didn't work, attempt the full flow (async)
          setTimeout(() => {
            if (!isRefreshingRef.current) fullRefreshAndReload();
          }, 0);

          return response;
        }

        if (isAuthStatus) {
          // console.log("[TokenRefreshHandler] Fetch response status indicates auth error:", response.status, url);

          // Avoid infinite retry loops by checking custom header
          const initHeaders = (init && init.headers) ? new Headers(init.headers as HeadersInit) : new Headers();
          const alreadyRetried = initHeaders.get("x-refresh-retry") === "1";

          if (!alreadyRetried) {
            // Try to silently refresh and retry request
            const refreshed = await silentRefreshAndPersist();
            if (refreshed) {
              try {
                initHeaders.set("x-refresh-retry", "1");
                const retryInit = { ...(init || {}), headers: initHeaders };
                const retryResp = await original(input, retryInit);
                return retryResp;
              } catch (retryErr) {
                console.error("[TokenRefreshHandler] Retry failed after refresh:", retryErr);
              }
            } else {
              console.warn("[TokenRefreshHandler] Silent refresh failed; will perform full refresh/login");
            }
          } else {
            console.debug("[TokenRefreshHandler] Request already retried once; not retrying:", url);
          }

          // mark cookie and trigger full flow asynchronously
          try {
            document.cookie = "token-needs-refresh=true; path=/";
          } catch (e) {
            /* ignore */
          }
          setTimeout(() => {
            if (!isRefreshingRef.current) fullRefreshAndReload();
          }, 0);
        }

        return response;
      } catch (err) {
        // network or CORS; rethrow so callers behave normally
        console.error("[TokenRefreshHandler] Network/fetch error:", err, url);
        throw err;
      }
    };

    return () => {
      // restore original on unmount
      if (originalFetchRef.current) {
        window.fetch = originalFetchRef.current;
        originalFetchRef.current = null;
        console.debug("[TokenRefreshHandler] Restored original fetch on unmount");
      }
    };
    // We intentionally do not include silentRefreshAndPersist/fullRefreshAndReload in the deps
    // because we want the interceptor to install exactly once on mount; the functions use refs and stable closures.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Poll for token-needs-refresh cookie occasionally (when tab is visible we'll try sooner).
  useEffect(() => {
    if (typeof window === "undefined") return;

    const check = () => {
      try {
        const needs = document.cookie.includes("token-needs-refresh=true");
        if (needs && !isRefreshingRef.current) {
          // console.log("[TokenRefreshHandler] Poll detected token-needs-refresh cookie; triggering full refresh");
          fullRefreshAndReload();
        }
      } catch (e) {
        /* ignore cookie read errors */
      }
    };

    const interval = setInterval(check, 2000);
    // initial check
    check();

    return () => clearInterval(interval);
  }, [fullRefreshAndReload]);

  // Visibility change: if tab becomes visible try to refresh faster
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "visible" && !isRefreshingRef.current) {
        try {
          const needs = document.cookie.includes("token-needs-refresh=true");
          if (needs) {
            // console.log("[TokenRefreshHandler] Visibility change detected and token-needs-refresh cookie present");
            fullRefreshAndReload();
          }
        } catch (e) {
          /* ignore */
        }
      }
    };
    window.addEventListener("visibilitychange", onVisibility);
    return () => window.removeEventListener("visibilitychange", onVisibility);
  }, [fullRefreshAndReload]);

  return null;
}
