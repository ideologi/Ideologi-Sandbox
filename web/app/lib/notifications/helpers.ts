// Simple helper functions for triggering notifications
// Just call these functions after key user actions

import { SimpleNotificationDetector } from "./simpleDetector";

/**
 * Call this after a user successfully publishes a hyperlogue
 * This will trigger the "Congratulations on publishing" notification
 */
export const markHyperloguePublished = () => {
  SimpleNotificationDetector.markHyperloguePublished();
};

/**
 * Call this after a user successfully submits an insight
 * This will trigger the "Insight submitted successfully" notification
 */
export const markInsightSubmitted = () => {
  SimpleNotificationDetector.markInsightSubmitted();
};

/**
 * Call this after a user completes all their evaluations
 * This will trigger the "Evaluations complete" notification
 */
export const markEvaluationsCompleted = () => {
  SimpleNotificationDetector.markEvaluationsCompleted();
};

/**
 * Alternative: Add URL parameters to trigger notifications
 * You can redirect users with these parameters instead of using the mark functions
 */
export const getRedirectURLs = {
  afterPublishing: (hyperlogueId: string) => `/hyperlogues/${hyperlogueId}?published=true`,
  afterSubmitting: () => `/activity?submitted=true`,
  afterEvaluating: () => `/activity/share?evaluated=true`,
};