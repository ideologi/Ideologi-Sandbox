import { HyperlogueStatus } from "@/app/lib/types/hyperlogue";

/**
 * Shared types for email service
 */

// Custom notification types beyond the standard status updates
export enum NotificationType {
  SUBMISSION_RECEIVED = "SUBMISSION_RECEIVED",
  EVALUATION_REMINDER = "EVALUATION_REMINDER",
  SUBMISSION_DEADLINE_APPROACHING = "SUBMISSION_DEADLINE_APPROACHING",
  EVALUATION_DEADLINE_APPROACHING = "EVALUATION_DEADLINE_APPROACHING",
  WINNER_ANNOUNCEMENT = "WINNER_ANNOUNCEMENT",
  PAYOUT_COMPLETED = "PAYOUT_COMPLETED",
  WELCOME = "WELCOME",
  PASSWORD_RESET = "PASSWORD_RESET",
  ACCOUNT_VERIFICATION = "ACCOUNT_VERIFICATION"
}

export interface EmailNotificationPayload {
  id: string;
  title: string;
  status: HyperlogueStatus;
  participantIds?: string[];
  reason?: string;
}

export interface EmailTemplate {
  subject: string;
  htmlContent: string;
  textContent: string;
}

export interface UserNotification {
  id: string;
  email: string;
  username: string;
  firstName?: string;
  lastName?: string;
  displayName?: string;
}

/**
 * SECURITY CRITICAL: Contains PII (Personally Identifiable Information)
 * 
 * This interface is specifically for server-side email notification functions
 * that require access to sensitive user data. Functions returning this type
 * must have proper security validations in place.
 * 
 * Contains PII fields:
 * - email: User's email address
 * - firstName: User's first name
 * - lastName: User's last name
 * - username: User's chosen username
 */
export interface UserPIIForNotification {
  id: string;
  email: string;
  username: string;
  firstName?: string;
  lastName?: string;
  displayName?: string;
}

/**
 * SECURITY CRITICAL: Contains PII (Personally Identifiable Information)
 * 
 * This interface is specifically for server-side hyperlogue notification functions
 * that require access to sensitive user data for multiple participants.
 * Functions returning this type must have proper security validations in place.
 * 
 * Contains PII fields for each user:
 * - email: User's email address
 * - firstName: User's first name  
 * - lastName: User's last name
 * - username: User's chosen username
 */
export interface HyperlogueNotificationData {
  users: UserPIIForNotification[];
  hyperlogueInfo: {
    id: string;
    title: string;
    submissionDeadline: Date;
    evaluationCompletionDate: string | null;
    initiatorUsername: string;
  } | null;
}
