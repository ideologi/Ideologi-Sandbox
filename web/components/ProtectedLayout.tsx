"use client";

import { useEffect } from 'react';
import { usePrivy } from '@privy-io/react-auth';
import { useUserProfile } from '@/app/hooks/useUserProfile';
import { useRouter, usePathname } from 'next/navigation';
import { isPublicRoute } from '@/app/lib/auth/route-access';

/**
 * Client-side wrapper component that protects routes by checking authentication status
 * This provides an additional layer of protection alongside server-side middleware
 * 
 * Redirects to home page if user is not authenticated
 */
export default function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { authenticated, ready } = usePrivy();
  const { user, isLoading } = useUserProfile();
  const isPublic = isPublicRoute(pathname);

  useEffect(() => {
    // Only check after Privy is ready and user query has loaded
    if (!ready || isLoading) return;

    // Public pages are accessible without authentication.
    if (isPublic) return;

    // If Privy shows not authenticated or user data is null, redirect to home
    // A missing walletAddress is treated as incomplete onboarding.
    if (!authenticated || !user || !user.walletAddress) {
      console.log('[ProtectedLayout] User not authenticated, redirecting to home');
      
      // Get current path for redirect after login
      const encodedPath = encodeURIComponent(pathname);
      
      // Force a hard redirect to ensure all cached data is cleared
      window.location.href = `/?redirect=${encodedPath}`;
    }
  }, [authenticated, ready, user, isLoading, pathname, router, isPublic]);

  // Show loading state while checking authentication
  if (!ready || isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-current border-r-transparent align-[-0.125em] motion-reduce:animate-[spin_1.5s_linear_infinite]" />
          <p className="mt-4 text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  if (isPublic) {
    return <>{children}</>;
  }

  // Don't render children until we confirm authentication
  if (!authenticated || !user || !user.walletAddress) {
    return null;
  }

  // User is authenticated with a fully established account (wallet linked);
  // render the protected content. Onboarding (including wallet provisioning) is
  // completed as a single transaction on the auth screen before the user ever
  // reaches a protected route, so there is no background wallet recovery here.
  return <>{children}</>;
}