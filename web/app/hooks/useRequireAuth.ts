"use client";

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { usePrivy } from '@privy-io/react-auth';
import { useUserProfile } from './useUserProfile';

/**
 * Hook to protect client-side routes and redirect if user is not authenticated
 * This provides an additional layer of protection alongside middleware
 * 
 * @param redirectPath - Optional path to redirect to if not authenticated (defaults to "/")
 * @returns Object containing authentication status and user data
 */
export function useRequireAuth(redirectPath: string = '/') {
  const router = useRouter();
  const { authenticated, ready } = usePrivy();
  const { user, isLoading } = useUserProfile();

  useEffect(() => {
    // Only check after Privy is ready and user query has loaded
    if (!ready || isLoading) return;

    // If Privy shows not authenticated or user data is null, redirect
    if (!authenticated || !user) {
      console.log('[useRequireAuth] User not authenticated, redirecting to:', redirectPath);
      
      // Get current path for redirect after login
      const currentPath = window.location.pathname;
      const encodedPath = encodeURIComponent(currentPath);
      
      // Redirect with the current path as a parameter
      if (currentPath !== redirectPath) {
        window.location.href = `${redirectPath}?redirect=${encodedPath}`;
      } else {
        window.location.href = redirectPath;
      }
    }
  }, [authenticated, ready, user, isLoading, redirectPath, router]);

  return {
    isAuthenticated: authenticated && !!user,
    isLoading: !ready || isLoading,
    user,
  };
}