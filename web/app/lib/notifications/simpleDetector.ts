"use client";

import { NotificationContext } from "@/app/lib/types/notifications";

export class SimpleNotificationDetector {
  public static detectContext(
    pathname: string,
    searchParams: URLSearchParams,
    user?: any,
    hyperlogue?: any
  ): NotificationContext & {
    isNewUser: boolean;
    hasRecentlyPublished: boolean;
    hasRecentlySubmitted: boolean;
    hasCompletedEvaluations: boolean;
    visitedPage: string;
  } {
    
    // Determine user role
    let userRole: "initiator" | "participant" | "user" = "user";
    let isInitiator = false;
    let hasSubmissions = false;

    if (hyperlogue && user) {
      if (hyperlogue.userId === user.privyId) {
        userRole = "initiator";
        isInitiator = true;
      } else if (hyperlogue.submissions?.some((sub: any) => sub.userId === user.privyId)) {
        userRole = "participant";
        hasSubmissions = true;
      }
    }

    // Simple detection based on URL patterns and query params
    const context = {
      currentPage: pathname,
      userRole,
      userId: user?.privyId,
      hyperlogueId: hyperlogue?.id,
      isInitiator,
      hasSubmissions,
      recentActions: [`visited:${pathname}`],
      
      // Simple detections
      isNewUser: this.isNewUser(user),
      hasRecentlyPublished: this.hasRecentlyPublished(pathname, searchParams),
      hasRecentlySubmitted: this.hasRecentlySubmitted(pathname, searchParams),
      hasCompletedEvaluations: this.hasCompletedEvaluations(pathname, searchParams),
      visitedPage: pathname, // Track current page visit
    };

    return context;
  }

  private static isNewUser(user?: any): boolean {
    if (!user?.createdAt) return false;
    
    const userCreatedAt = new Date(user.createdAt);
    const now = new Date();
    const daysSinceCreation = (now.getTime() - userCreatedAt.getTime()) / (1000 * 60 * 60 * 24);
    
    // Consider user "new" if created within last 3 days
    return daysSinceCreation <= 3;
  }

  private static hasRecentlyPublished(pathname: string, searchParams: URLSearchParams): boolean {
    // ONLY check URL params for action-based notifications
    if (searchParams.get('published') === 'true') {
      return true;
    }
    if (searchParams.get('created') === 'true') {
      return true;
    }
    
    // Remove sessionStorage check to prevent persistent notifications
    return false;
  }

  private static hasRecentlySubmitted(pathname: string, searchParams: URLSearchParams): boolean {
    // ONLY check URL params for action-based notifications
    // This prevents showing "submitted" notification on every page
    if (searchParams.get('submitted') === 'true') {
      return true;
    }
    if (searchParams.get('joined') === 'true') {
      return true;
    }
    
    // Remove sessionStorage check to prevent persistent notifications
    // Client wants notifications only when URL params are present
    return false;
  }

  private static hasCompletedEvaluations(pathname: string, searchParams: URLSearchParams): boolean {
    // ONLY check URL params for action-based notifications
    if (searchParams.get('evaluated') === 'true') return true;
    if (searchParams.get('completed') === 'true') return true;
    
    // Remove sessionStorage check to prevent persistent notifications
    return false;
  }

  // Helper methods to set flags (much simpler than full action tracking)
  public static markHyperloguePublished(): void {
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('recently_created_hyperlogue', Date.now().toString());
    }
  }

  public static markInsightSubmitted(): void {
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('recently_submitted_insight', Date.now().toString());
    }
  }

  public static markEvaluationsCompleted(): void {
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('recently_completed_evaluations', Date.now().toString());
    }
  }
}