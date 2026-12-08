// Notification types and interfaces for the ContentPushDown system

export enum NotificationType {
  // Initiator scenarios
  INITIATOR_HL_PUBLISHED = "initiator_hl_published",
  
  // Participant scenarios
  PARTICIPANT_WELCOME = "participant_welcome",
  PARTICIPANT_INSIGHT_SUBMITTED = "participant_insight_submitted",
  PARTICIPANT_ACTIVITY_START_VISIT = "participant_activity_start_visit",
  PARTICIPANT_EVALUATIONS_COMPLETE = "participant_evaluations_complete",
  PARTICIPANT_IN_PROGRESS_VISIT = "participant_in_progress_visit",
  PARTICIPANT_INSIGHT_MATCHES_VIEW = "participant_insight_matches_view",
  
  // User (general) scenarios
  USER_IN_PROGRESS_VISIT = "user_in_progress_visit",
  USER_FINAL_RESULTS_VISIT = "user_final_results_visit",
  USER_INSIGHT_MATCHES_VIEW = "user_insight_matches_view",
  USER_HL_OPEN_VISIT = "user_hl_open_visit",
}

export interface NotificationMessage {
  type: NotificationType;
  title: string;
  description: string;
  ctaText?: string;
  ctaAction?: string; // URL to navigate to
  showOnPages: string[]; // Array of page paths where this notification can appear
  userRole: "initiator" | "participant" | "user" | "any";
  triggerConditions?: {
    // Conditions that must be met for this notification to show
    hasRecentlyPublished?: boolean;
    hasRecentlySubmitted?: boolean;
    hasCompletedEvaluations?: boolean;
    isNewUser?: boolean;
    visitedPage?: string;
  };
}

export interface NotificationState {
  [key: string]: {
    dismissed: boolean;
    lastShown: number;
    showCount: number;
    dismissedAt?: number;
  };
}

export interface NotificationContext {
  currentPage: string;
  userRole: "initiator" | "participant" | "user";
  userId?: string;
  hyperlogueId?: string;
  isInitiator?: boolean;
  hasSubmissions?: boolean;
  recentActions?: string[];
}