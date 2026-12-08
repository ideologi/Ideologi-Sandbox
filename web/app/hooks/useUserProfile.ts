"use client";

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { User } from '@/app/lib/types/user';
import { PublicUser } from '@/app/lib/data/auth';
import { getCsrfHeaders } from '../lib/client/csrf';

// Query keys for React Query
export const USER_QUERY_KEYS = {
  profile: ['user', 'profile'] as const,
  details: (userId?: string) => ['user', 'details', userId] as const,
} as const;

// Custom hook for user profile management
export function useUserProfile() {
  const queryClient = useQueryClient();

  // Query for fetching user profile
  const {
    data: user,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: USER_QUERY_KEYS.profile,
    queryFn: async (): Promise<PublicUser | null> => {
      const response = await fetch('/api/user');

      if (response.status === 401) {
        return null; // Not authenticated
      }

      if (response.status === 404) {
        return null; // User not found in database
      }

      if (!response.ok) {
        throw new Error('Failed to fetch user profile');
      }

      return response.json();
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes (previously cacheTime)
    retry: (failureCount, error: any) => {
      // Don't retry on 401 or 404 errors
      if (error?.status === 401 || error?.status === 404) return false;
      return failureCount < 3;
    },
  });

  // Mutation for updating user profile
  const updateProfileMutation = useMutation({
    mutationFn: async (profileData: Partial<User>) => {
      const response = await fetch('/api/user', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...getCsrfHeaders()
        },
        body: JSON.stringify(profileData),
      });

      if (!response.ok) {
        throw new Error('Failed to update profile');
      }

      return response.json();
    },
    onSuccess: (updatedUser) => {
      // Optimistically update the cache
      queryClient.setQueryData(USER_QUERY_KEYS.profile, updatedUser);

      // Invalidate related queries to ensure consistency
      queryClient.invalidateQueries({
        queryKey: USER_QUERY_KEYS.profile,
      });
    },
    onError: (error) => {
      console.error('Profile update failed:', error);
      // Optionally invalidate to refetch fresh data
      queryClient.invalidateQueries({
        queryKey: USER_QUERY_KEYS.profile,
      });
    },
  });

  // Helper function to manually invalidate user data
  const invalidateUserData = () => {
    queryClient.invalidateQueries({
      queryKey: USER_QUERY_KEYS.profile,
    });
  };

  // Helper function to set user data (for external auth updates)
  const setUserData = (userData: PublicUser | null) => {
    queryClient.setQueryData(USER_QUERY_KEYS.profile, userData);
  };

  // Helper function to clear user data (for logout)
  const clearUserData = () => {
    queryClient.setQueryData(USER_QUERY_KEYS.profile, null);
    queryClient.removeQueries({
      queryKey: USER_QUERY_KEYS.profile,
    });
  };

  return {
    user,
    isLoading,
    error,
    refetch,
    updateProfile: updateProfileMutation.mutate,
    updateProfileAsync: updateProfileMutation.mutateAsync,
    isUpdating: updateProfileMutation.isPending,
    updateError: updateProfileMutation.error,
    invalidateUserData,
    setUserData,
    clearUserData,
  };
}

// Hook for other components that just need to trigger user data refresh
export function useUserActions() {
  const queryClient = useQueryClient();

  const invalidateUserProfile = () => {
    queryClient.invalidateQueries({
      queryKey: USER_QUERY_KEYS.profile,
    });
  };

  const refreshUserProfile = () => {
    return queryClient.refetchQueries({
      queryKey: USER_QUERY_KEYS.profile,
    });
  };

  return {
    invalidateUserProfile,
    refreshUserProfile,
  };
}
