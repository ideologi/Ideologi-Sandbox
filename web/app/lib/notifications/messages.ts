import { NotificationMessage, NotificationType } from "@/app/lib/types/notifications";

export const NOTIFICATION_MESSAGES: Record<NotificationType, NotificationMessage> = {
  [NotificationType.INITIATOR_HL_PUBLISHED]: {
    type: NotificationType.INITIATOR_HL_PUBLISHED,
    title: "Successfully Published Hyperlogue!",
    description: "Congratulations on publishing your Hyperlogue! Once your HL has been validated, you will see it appear on the 'Hyperlogue Open' tab.",
    ctaText: "View Open Hyperlogues",
    ctaAction: "/hyperlogues",
    showOnPages: ["/hyperlogues", "/hyperlogues/[id]", "/hyperlogues/create"],
    userRole: "any",
    triggerConditions: {
      hasRecentlyPublished: true,
    },
  },

  [NotificationType.PARTICIPANT_WELCOME]: {
    type: NotificationType.PARTICIPANT_WELCOME,
    title: "Welcome to Ideologi!",
    description: "Congratulations! Welcome to Ideologi! Your next step is to go to the \"Hyperlogue Open\" tab to look for Hyperlogues that you are interested in joining.",
    ctaText: "Browse Hyperlogues",
    ctaAction: "/hyperlogues",
    showOnPages: ["/hyperlogues", "/activity", "/profile"],
    userRole: "any",
    triggerConditions: {
      isNewUser: true,
    },
  },

  [NotificationType.PARTICIPANT_INSIGHT_SUBMITTED]: {
    type: NotificationType.PARTICIPANT_INSIGHT_SUBMITTED,
    title: "Insight Submitted Successfully!",
    description: "Congratulations! You submitted your Insight. Your next step is to go to the \"Activity Start\" tab to see when the Evaluation period starts.",
    ctaText: "View Activity Start",
    ctaAction: "/activity",
    showOnPages: ["/activity", "/hyperlogues/[id]"],
    userRole: "any", // Allow any user role when they have recently submitted
    triggerConditions: {
      hasRecentlySubmitted: true,
    },
  },

  [NotificationType.PARTICIPANT_ACTIVITY_START_VISIT]: {
    type: NotificationType.PARTICIPANT_ACTIVITY_START_VISIT,
    title: "Ready for Evaluations",
    description: "Your next step is to go to the \"Activity Share\" tab to begin your Evaluations once the Evaluation period starts.",
    ctaText: "Go to Activity Share",
    ctaAction: "/activity/share",
    showOnPages: ["/activity"],
    userRole: "any",
    triggerConditions: {
      visitedPage: "/activity",
    },
  },

  [NotificationType.PARTICIPANT_EVALUATIONS_COMPLETE]: {
    type: NotificationType.PARTICIPANT_EVALUATIONS_COMPLETE,
    title: "Evaluations Complete!",
    description: "Congratulations! You have completed all of your Evaluations. Your next step is to go to the \"Hyperlogue In Progress\" tab to see when the results will be posted.",
    ctaText: "View In Progress",
    ctaAction: "/hyperlogues/in-progress",
    showOnPages: ["/activity/share", "/hyperlogues/[id]/evaluation"],
    userRole: "any",
    triggerConditions: {
      hasCompletedEvaluations: true,
    },
  },

  [NotificationType.PARTICIPANT_IN_PROGRESS_VISIT]: {
    type: NotificationType.PARTICIPANT_IN_PROGRESS_VISIT,
    title: "Check Your Results",
    description: "Your next step is to go to the \"Activity Score\" tab to see how you did once the Results are available to view.",
    ctaText: "View Activity Score",
    ctaAction: "/activity/score",
    showOnPages: ["/hyperlogues/in-progress"],
    userRole: "any",
    triggerConditions: {
      visitedPage: "/hyperlogues/in-progress",
    },
  },

  [NotificationType.PARTICIPANT_INSIGHT_MATCHES_VIEW]: {
    type: NotificationType.PARTICIPANT_INSIGHT_MATCHES_VIEW,
    title: "Claim Your Rewards",
    description: "Your next step is to select \"Claim Rewards\" to collect the tokens awarded to you by your peers.",
    ctaText: "Claim Rewards",
    ctaAction: "#claim-rewards",
    showOnPages: ["/hyperlogues/[id]/insight/matches"],
    userRole: "any",
    triggerConditions: {
      visitedPage: "/hyperlogues/[id]/insight/matches",
    },
  },

  [NotificationType.USER_IN_PROGRESS_VISIT]: {
    type: NotificationType.USER_IN_PROGRESS_VISIT,
    title: "Results Coming Soon",
    description: "Your next step is to go to the \"Hyperlogue Completed\" tab to see the outcome once the Results are available to view.",
    ctaText: "View Results",
    ctaAction: "/hyperlogues/posted",
    showOnPages: ["/hyperlogues/in-progress"],
    userRole: "any",
    triggerConditions: {
      visitedPage: "/hyperlogues/in-progress",
    },
  },

  [NotificationType.USER_FINAL_RESULTS_VISIT]: {
    type: NotificationType.USER_FINAL_RESULTS_VISIT,
    title: "Explore Insights",
    description: "Your next step is to choose an Insight from the Results List to see more detail and who they competed against.",
    ctaText: "Browse Insights",
    ctaAction: "#insights-list",
    showOnPages: ["/hyperlogues/posted", "/hyperlogues/[id]/posted"],
    userRole: "any",
    triggerConditions: {
      visitedPage: "/hyperlogues/posted",
    },
  },

  [NotificationType.USER_INSIGHT_MATCHES_VIEW]: {
    type: NotificationType.USER_INSIGHT_MATCHES_VIEW,
    title: "Join More Hyperlogues",
    description: "Your next step is to go to the \"Hyperlogue Open\" tab to look for Hyperlogues that you are interested in joining.",
    ctaText: "Browse Open Hyperlogues",
    ctaAction: "/hyperlogues",
    showOnPages: ["/hyperlogues/[id]/insight/matches"],
    userRole: "any",
    triggerConditions: {
      visitedPage: "/hyperlogues/[id]/insight/matches",
    },
  },

  [NotificationType.USER_HL_OPEN_VISIT]: {
    type: NotificationType.USER_HL_OPEN_VISIT,
    title: "Join a Hyperlogue",
    description: "Your next step is to \"Join a Hyperlogue\" that you find interesting, and submit your Insight by the submission deadline.",
    ctaText: "Find Hyperlogues",
    ctaAction: "#hyperlogues-list",
    showOnPages: ["/hyperlogues"],
    userRole: "any",
    triggerConditions: {
      visitedPage: "/hyperlogues",
    },
  },
};