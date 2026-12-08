export { NOTIFICATION_MESSAGES } from "./messages";
export * from "../types/notifications";

// Common action types for easy reference
export const ACTION_TYPES = {
  PUBLISHED_HYPERLOGUE: "published_hyperlogue",
  SUBMITTED_INSIGHT: "submitted_insight",
  COMPLETED_EVALUATIONS: "completed_evaluations",
  VISITED_PAGE: "visited_page",
  JOINED_HYPERLOGUE: "joined_hyperlogue",
  CLAIMED_REWARDS: "claimed_rewards",
} as const;
