"use client";

import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import ContentPushDown from "./ContentPushDown";
import { useNotificationManager } from "@/app/lib/notifications/NotificationProvider";
import { SimpleNotificationDetector } from "@/app/lib/notifications/simpleDetector";
import { NotificationMessage, NotificationType, NotificationContext } from "@/app/lib/types/notifications";
import { NOTIFICATION_MESSAGES } from "@/app/lib/notifications/messages";

/**
 * INFINITE LOOP PREVENTION FIX
 * 
 * This component was previously susceptible to infinite re-render loops due to:
 * 1. Object reference instability - passing full user/hyperlogue objects to useEffect dependencies
 * 2. Array reference dependencies - hyperlogue.submissions array changing reference even with same content
 * 3. Hidden dependencies - detectContext accessing object properties not declared in dependency array
 * 4. State update cycles - markNotificationShown triggering state changes that could affect dependencies
 * 
 * SOLUTION:
 * 1. Extract ALL primitives (strings, numbers, booleans) from objects to avoid reference dependencies
 * 2. Use useMemo with only primitive dependencies to create stable context objects
 * 3. Convert searchParams object to searchParamsString to avoid URLSearchParams reference changes
 * 4. Separate NotificationContext (interface-compliant) from additional detection flags
 * 5. Use string parsing instead of URLSearchParams.get() to avoid object method dependencies
 * 6. Memoize hasUserSubmissions separately to handle submissions array reference changes
 * 
 * The fix ensures useEffect only runs when actual values change, not when object references change.
 */

interface ContentPushDownWrapperProps {
  user?: any;
  hyperlogue?: any;
}

export default function ContentPushDownWrapper({
  user,
  hyperlogue
}: ContentPushDownWrapperProps) {
  const [notification, setNotification] = useState<NotificationMessage | null>(null);
  const [isVisible, setIsVisible] = useState(false);
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { shouldShowNotification, markNotificationShown, dismissNotification } = useNotificationManager();

  // Extract all primitives to avoid stale closures and object reference dependencies
  const userId = user?.privyId;
  const userCreatedAt = user?.createdAt;
  const hyperlogueId = hyperlogue?.id;
  const hyperlogueOwnerId = hyperlogue?.userId;
  const searchParamsString = searchParams?.toString() || '';

  // Extract submission data as primitives to avoid array reference dependencies
  // Create a stable string representation of submission user IDs to use as a dependency
  // This prevents the useMemo from recalculating when the array reference changes but content is the same
  const submissionUserIdsString = hyperlogue?.submissions?.map((sub: any) => sub.userId).sort().join(',') || '';

  const hasUserSubmissions = useMemo(() => {
    return userId && submissionUserIdsString ? submissionUserIdsString.split(',').includes(userId) : false;
  }, [userId, submissionUserIdsString]);

  // Create a stable context object using only primitives, matching NotificationContext interface
  const contextData = useMemo(() => {
    const userRole: "initiator" | "participant" | "user" = (() => {
      if (hyperlogueId && userId) {
        if (hyperlogueOwnerId === userId) return "initiator";
        if (hasUserSubmissions) return "participant";
      }
      return "user";
    })();

    // Create context object matching NotificationContext interface exactly
    const context: NotificationContext = {
      currentPage: pathname,
      userRole,
      userId,
      hyperlogueId,
      isInitiator: hyperlogueOwnerId === userId,
      hasSubmissions: hasUserSubmissions,
      recentActions: [`visited:${pathname}`],
    };

    return context;
  }, [pathname, searchParamsString, userId, userCreatedAt, hyperlogueId, hyperlogueOwnerId, hasUserSubmissions]);

  // Separate context for additional detection flags (not part of NotificationContext interface)
  const detectionFlags = useMemo(() => ({
    isNewUser: (() => {
      if (!userCreatedAt) return false;
      const userCreatedAtDate = new Date(userCreatedAt);
      const now = new Date();
      const daysSinceCreation = (now.getTime() - userCreatedAtDate.getTime()) / (1000 * 60 * 60 * 24);
      return daysSinceCreation <= 3;
    })(),
    hasRecentlyPublished: searchParamsString.includes('published=true') || searchParamsString.includes('created=true'),
    hasRecentlySubmitted: searchParamsString.includes('submitted=true') || searchParamsString.includes('joined=true'),
    hasCompletedEvaluations: searchParamsString.includes('evaluated=true') || searchParamsString.includes('completed=true'),
    visitedPage: pathname,
  }), [searchParamsString, pathname, userCreatedAt]);



  // Separate notification detection
  const detectNotificationToShow = useCallback((context: NotificationContext, flags: any) => {
    // Priority order for notifications (same as in provider)
    const priorityOrder = [
      NotificationType.INITIATOR_HL_PUBLISHED,
      NotificationType.PARTICIPANT_WELCOME,
      NotificationType.PARTICIPANT_INSIGHT_SUBMITTED,
      NotificationType.PARTICIPANT_EVALUATIONS_COMPLETE,
      NotificationType.PARTICIPANT_INSIGHT_MATCHES_VIEW,
      NotificationType.PARTICIPANT_ACTIVITY_START_VISIT,
      NotificationType.PARTICIPANT_IN_PROGRESS_VISIT,
      NotificationType.USER_INSIGHT_MATCHES_VIEW,
      NotificationType.USER_FINAL_RESULTS_VISIT,
      NotificationType.USER_IN_PROGRESS_VISIT,
      NotificationType.USER_HL_OPEN_VISIT,
    ];

    for (const type of priorityOrder) {
      if (shouldShowNotification(type, { ...context, ...flags })) {
        return { type, message: NOTIFICATION_MESSAGES[type] };
      }
    }

    return null;
  }, [shouldShowNotification]);

  // Track the currently shown notification to avoid marking the same one multiple times
  const currentNotificationTypeRef = useRef<NotificationType | null>(null);

  // Effect for detecting notifications (no side effects here)
  useEffect(() => {
    const result = detectNotificationToShow(contextData, detectionFlags);

    if (result) {
      setNotification(result.message);
      setIsVisible(true);

      // Store the notification type for marking as shown
      currentNotificationTypeRef.current = result.type;
    } else {
      setIsVisible(false);
      setNotification(null);
      currentNotificationTypeRef.current = null;
    }
  }, [detectNotificationToShow, contextData, detectionFlags]);

  // Separate effect for marking notification as shown (side effect)
  useEffect(() => {
    if (isVisible && notification && currentNotificationTypeRef.current) {
      // Mark as shown only when the notification is actually displayed
      markNotificationShown(currentNotificationTypeRef.current);
    }
  }, [isVisible, notification, markNotificationShown]);

  const handleHideNotification = useCallback(() => {
    if (notification && currentNotificationTypeRef.current) {
      // Pass context to dismissal for action-specific tracking
      dismissNotification(currentNotificationTypeRef.current, { ...contextData, ...detectionFlags });
    }
    setIsVisible(false);
  }, [notification, dismissNotification, contextData, detectionFlags]);

  const handleCTAAction = useCallback(() => {
    if (notification?.ctaAction) {
      if (notification.ctaAction.startsWith('#')) {
        // Handle anchor links or special actions
        if (notification.ctaAction === '#claim-rewards') {
          // Trigger claim rewards action
          console.log("Triggering claim rewards action");
          // You would implement the actual claim logic here
        } else if (notification.ctaAction === '#insights-list') {
          // Scroll to insights list or stay on page
          console.log("Scrolling to insights list");
        } else if (notification.ctaAction === '#hyperlogues-list') {
          // Scroll to hyperlogues list
          console.log("Scrolling to hyperlogues list");
        }
        // Hide notification after special actions
        handleHideNotification();
      } else {
        // Check if user is already on the target page
        const targetPath = notification.ctaAction;
        const currentPath = pathname;

        if (currentPath === targetPath) {
          // User is already on the target page, just dismiss the notification
          handleHideNotification();
        } else {
          // Navigate to URL and dismiss notification
          router.push(targetPath);
          handleHideNotification();
        }
      }
    } else {
      // No action defined, just hide notification
      handleHideNotification();
    }
  }, [notification, pathname, router, handleHideNotification]);

  if (!notification || !isVisible) {
    return null;
  }

  return (
    <div className="px-4 pt-4">
      <ContentPushDown
        title={notification.title}
        description={notification.description}
        ctaText={notification.ctaText}
        ctaAction={notification.ctaText ? handleCTAAction : undefined}
        onHide={handleHideNotification}
        isVisible={isVisible}
      />
    </div>
  );
}
