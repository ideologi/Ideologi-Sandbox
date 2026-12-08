"use client";

import { usePrivy } from "@privy-io/react-auth";
import { useCallback } from "react";

/**
 * Hook for handling authentication errors and token refresh
 *
 * NOTE: Our API routes use cookie-based authentication (privy-token cookie),
 * so most fetch requests don't need explicit token headers.
 * This hook is mainly for handling 401 errors and triggering token refresh.
 */
export function useTokenManager() {
  const { login, authenticated, ready } = usePrivy();

  /**
   * Force a token refresh by triggering the TokenRefreshHandler
   */
  const triggerRefresh = useCallback(() => {
    document.cookie = "token-needs-refresh=true; path=/";
  }, []);

  /**
   * Handle authentication errors (401 responses) by triggering refresh
   */
  const handleAuthError = useCallback(() => {
    triggerRefresh();
    // If refresh doesn't work, the TokenRefreshHandler will trigger login
  }, [triggerRefresh]);

  /**
   * Check if user is ready and authenticated for making API calls
   */
  const isAuthReady = useCallback(() => {
    return ready && authenticated;
  }, [ready, authenticated]);

  return {
    triggerRefresh,
    handleAuthError,
    isAuthReady,
    isReady: ready,
    isAuthenticated: authenticated,
  };
}
