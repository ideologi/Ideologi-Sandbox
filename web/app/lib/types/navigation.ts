export enum HyperlogueNavigationSource {
  // Activity Tab Sources
  ACTIVITY_START_PARTICIPANT = "activity_start_participant", // Corresponds to /activity/page.tsx
  ACTIVITY_SHARE_PARTICIPANT = "activity_share_participant", // Corresponds to /activity/share/page.tsx
  ACTIVITY_SCORE_PARTICIPANT = "activity_score_participant", // Corresponds to /activity/score/page.tsx
  ACTIVITY_START_INITIATOR = "activity_start_initiator", // Corresponds to /activity/page.tsx
  ACTIVITY_SHARE_INITIATOR = "activity_share_initiator", // Corresponds to /activity/share/page.tsx
  ACTIVITY_SCORE_INITIATOR = "activity_score_initiator", // Corresponds to /activity/score/page.tsx

  // Hyperlogues List Sources
  HYPERLOGUES_OPEN_FOLLOWING = "hyperlogues_open_following", // Corresponds to /hyperlogues/page.tsx
  HYPERLOGUES_OPEN_GENERAL = "hyperlogues_open_general", // Corresponds to /hyperlogues/general/page.tsx
  HYPERLOGUES_IN_PROGRESS_FOLLOWING = "hyperlogues_in_progress_following", // Corresponds to /hyperlogues/in-progress/page.tsx
  HYPERLOGUES_IN_PROGRESS_GENERAL = "hyperlogues_in_progress_general", // Corresponds to /hyperlogues/in-progress/page.tsx
  HYPERLOGUES_POSTED_FOLLOWING = "hyperlogues_posted_following", // Corresponds to /hyperlogues/posted/page.tsx
  HYPERLOGUES_POSTED_GENERAL = "hyperlogues_posted_general", // Corresponds to /hyperlogues/posted/page.tsx

  // Profile Source
  PROFILE_HYPERLOGUES_INITIATOR = "profile_hyperlogues_initiator", // Corresponds to /profile/[identifier]/page.tsx
  PROFILE_HYPERLOGUES_PARTICIPANT = "profile_hyperlogues_participant", // Corresponds to /profile/[identifier]/page.tsx
}

export const HYPERLOGUE_BACK_FALLBACK = "/hyperlogues";

// Where a back arrow should land for a hyperlogue opened from `source`. Falls
// back to the open list when the source is absent or unrecognised, since a link
// that arrives without one still has to go somewhere sensible.
export function hyperlogueBackHref(
  source?: HyperlogueNavigationSource,
  profileId?: string
): string {
  switch (source) {
    case HyperlogueNavigationSource.ACTIVITY_START_PARTICIPANT:
    case HyperlogueNavigationSource.ACTIVITY_START_INITIATOR:
      return "/activity";
    case HyperlogueNavigationSource.ACTIVITY_SHARE_PARTICIPANT:
    case HyperlogueNavigationSource.ACTIVITY_SHARE_INITIATOR:
      return "/activity/share";
    case HyperlogueNavigationSource.ACTIVITY_SCORE_PARTICIPANT:
    case HyperlogueNavigationSource.ACTIVITY_SCORE_INITIATOR:
      return "/activity/score";
    case HyperlogueNavigationSource.HYPERLOGUES_IN_PROGRESS_FOLLOWING:
    case HyperlogueNavigationSource.HYPERLOGUES_IN_PROGRESS_GENERAL:
      return "/hyperlogues/in-progress";
    case HyperlogueNavigationSource.HYPERLOGUES_POSTED_FOLLOWING:
    case HyperlogueNavigationSource.HYPERLOGUES_POSTED_GENERAL:
      return "/hyperlogues/posted";
    case HyperlogueNavigationSource.HYPERLOGUES_OPEN_FOLLOWING:
    case HyperlogueNavigationSource.HYPERLOGUES_OPEN_GENERAL:
      return HYPERLOGUE_BACK_FALLBACK;
    case HyperlogueNavigationSource.PROFILE_HYPERLOGUES_INITIATOR:
    case HyperlogueNavigationSource.PROFILE_HYPERLOGUES_PARTICIPANT:
      return profileId ? `/profile/${profileId}` : HYPERLOGUE_BACK_FALLBACK;
    default:
      return HYPERLOGUE_BACK_FALLBACK;
  }
}
