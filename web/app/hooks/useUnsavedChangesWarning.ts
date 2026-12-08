"use client";

import { useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";

interface UseUnsavedChangesWarningOptions {
  /**
   * Whether there are unsaved changes that should trigger a warning
   */
  hasUnsavedChanges: boolean;
  /**
   * Custom message to show in the confirmation dialog
   * @default "You have unsaved changes. Are you sure you want to leave this page?"
   */
  message?: string;
  /**
   * Callback to run when user confirms navigation (useful for cleanup)
   */
  onConfirmNavigation?: () => void;
}

/**
 * Hook to warn users when they try to navigate away from a page with unsaved changes.
 * 
 * This hook handles:
 * 1. Browser beforeunload event (closing tab, refreshing page)
 * 2. Next.js router navigation (push, replace, back, forward)
 * 3. Link clicks within the app
 * 
 * @example
 * ```tsx
 * const [formData, setFormData] = useState(initialData);
 * const hasChanges = JSON.stringify(formData) !== JSON.stringify(initialData);
 * 
 * useUnsavedChangesWarning({ hasUnsavedChanges: hasChanges });
 * ```
 */
export function useUnsavedChangesWarning({
  hasUnsavedChanges,
  message = "You have unsaved changes. Are you sure you want to leave this page?",
  onConfirmNavigation,
}: UseUnsavedChangesWarningOptions) {
  const router = useRouter();
  const hasShownWarningRef = useRef(false);

  // Reset warning shown state when unsaved changes state changes
  useEffect(() => {
    if (!hasUnsavedChanges) {
      hasShownWarningRef.current = false;
    }
  }, [hasUnsavedChanges]);

  // Handle browser beforeunload event
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasUnsavedChanges && !hasShownWarningRef.current) {
        e.preventDefault();
        e.returnValue = "";
        return "";
      }
    };

    if (hasUnsavedChanges) {
      window.addEventListener("beforeunload", handleBeforeUnload);
    }

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [hasUnsavedChanges]);

  // Handle Next.js router navigation
  useEffect(() => {
    if (!hasUnsavedChanges) return;

    // Store original router methods
    const originalPush = router.push;
    const originalReplace = router.replace;
    const originalBack = router.back;
    const originalForward = router.forward;

    // Wrapper function to intercept navigation
    const wrapNavigationMethod = <T extends (...args: any[]) => any>(
      originalMethod: T
    ): T => {
      return ((...args: Parameters<T>) => {
        if (hasUnsavedChanges && !hasShownWarningRef.current) {
          const confirmNavigation = window.confirm(message);

          if (confirmNavigation) {
            hasShownWarningRef.current = true;
            onConfirmNavigation?.();
            return originalMethod.apply(router, args);
          } else {
            // Prevent navigation
            return Promise.resolve();
          }
        }
        return originalMethod.apply(router, args);
      }) as T;
    };

    // Override router methods
    router.push = wrapNavigationMethod(originalPush);
    router.replace = wrapNavigationMethod(originalReplace);
    router.back = wrapNavigationMethod(originalBack);
    router.forward = wrapNavigationMethod(originalForward);

    return () => {
      // Restore original router methods
      router.push = originalPush;
      router.replace = originalReplace;
      router.back = originalBack;
      router.forward = originalForward;
    };
  }, [hasUnsavedChanges, message, onConfirmNavigation, router]);

  /**
   * Call this function to manually reset the warning state
   * (e.g., after successfully saving the form)
   */
  const resetWarning = useCallback(() => {
    hasShownWarningRef.current = false;
  }, []);

  /**
   * Call this function to allow navigation without warning
   * (e.g., when programmatically navigating after a save)
   */
  const allowNavigation = useCallback(() => {
    hasShownWarningRef.current = true;
  }, []);

  return {
    resetWarning,
    allowNavigation,
  };
}
