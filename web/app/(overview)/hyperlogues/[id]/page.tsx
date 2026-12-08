import { fetchHyperlogue, fetchOptionalUser } from "@/app/lib/data";
import DetailHyperlogue from "@/components/hyperlogue/DetailHyperlogue";
import { Metadata } from "next";
import InsightNav from "@/app/ui/insight/insightNav";
import { notFound } from "next/navigation";
import { HyperlogueStatus } from "@/app/lib/types/hyperlogue";
import { getTokens } from "@/app/lib/query/token";
import { HyperlogueNavigationSource } from "@/app/lib/types/navigation";
import { fetchInitiatorEvaluatingHyperlogues, fetchInitiatorEvaluationCompleteHyperlogues, fetchInitiatorHyperlogues, fetchParticipantEvaluatingHyperlogues, fetchParticipantEvaluationCompleteHyperlogues, fetchParticipantHyperlogues, fetchUserHyperlogues } from "@/app/lib/data";
import { fetchFollowingInProgressHyperlogues, fetchFollowingOpenHyperlogues, fetchFollowingPostedHyperlogues, fetchInProgressHyperlogues, fetchOpenHyperlogues, fetchPostedHyperlogues } from "@/app/lib/query/hyperlogue";
import { getUserInitiatedHyperlogues, getUserParticipatedHyperlogues } from "@/app/lib/query/user";

export const metadata: Metadata = {
  title: "View Hyperlogue",
};

export const dynamic = "force-dynamic";
// Force dynamic rendering to prevent stale cache
export const revalidate = 0;

// Export the inferred type
export type fetchedHyperlogueType = Awaited<ReturnType<typeof fetchHyperlogue>>;

export default async function Page(
  props: {
    params: Promise<{ id: string }>,
    searchParams: Promise<{ post?: string, source?: HyperlogueNavigationSource, profileId?: string }>
  }
) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  const id = params.id;
  const source = searchParams.source;
  const profileId = searchParams.profileId;
  let showPostRoot = false;

  // Fetch hyperlogue and user data
  // Public page: user may be unauthenticated. fetchOptionalUser returns null
  // for a logged-out visitor but lets real errors propagate (no blanket catch).
  const [hyperlogue, user, tokens] = await Promise.all([
    fetchHyperlogue(id),
    fetchOptionalUser(),
    getTokens(),
  ]);

  if (!hyperlogue) {
    return notFound();
  }

  if (user &&
    (hyperlogue.status === HyperlogueStatus.EVALUATION_COMPLETE || hyperlogue.status === HyperlogueStatus.COMPLETED) &&
    (hyperlogue.user.privyId === user.privyId) &&
    (!hyperlogue.isPayoutRootPosted)) {
    showPostRoot = true;
  }

  let hyperloguesForNavigation: any[] = [];
  let currentIndex = -1;

  if (source) {
    const query = "";
    const currentPage = 1;

    try {
      switch (source) {
        case HyperlogueNavigationSource.ACTIVITY_START_PARTICIPANT: {
          const { hyperlogues } = await fetchParticipantHyperlogues(query, currentPage);
          hyperloguesForNavigation = hyperlogues;
          break;
        }
        case HyperlogueNavigationSource.ACTIVITY_START_INITIATOR: {
          const { hyperlogues } = await fetchInitiatorHyperlogues(query, currentPage);
          hyperloguesForNavigation = hyperlogues;
          break;
        }
        case HyperlogueNavigationSource.ACTIVITY_SHARE_PARTICIPANT: {
          const { hyperlogues } = await fetchParticipantEvaluatingHyperlogues(query, currentPage);
          hyperloguesForNavigation = hyperlogues;
          break;
        }
        case HyperlogueNavigationSource.ACTIVITY_SHARE_INITIATOR: {
          const { hyperlogues } = await fetchInitiatorEvaluatingHyperlogues(query, currentPage);
          hyperloguesForNavigation = hyperlogues;
          break;
        }
        case HyperlogueNavigationSource.ACTIVITY_SCORE_PARTICIPANT: {
          const { hyperlogues } = await fetchParticipantEvaluationCompleteHyperlogues(query, currentPage);
          hyperloguesForNavigation = hyperlogues;
          break;
        }
        case HyperlogueNavigationSource.ACTIVITY_SCORE_INITIATOR: {
          const { hyperlogues } = await fetchInitiatorEvaluationCompleteHyperlogues(query, currentPage);
          hyperloguesForNavigation = hyperlogues;
          break;
        }
        case HyperlogueNavigationSource.HYPERLOGUES_OPEN_FOLLOWING: {
          hyperloguesForNavigation = await fetchFollowingOpenHyperlogues(query, currentPage);
          break;
        }
        case HyperlogueNavigationSource.HYPERLOGUES_OPEN_GENERAL: {
          hyperloguesForNavigation = await fetchOpenHyperlogues(query, currentPage);
          break;
        }
        case HyperlogueNavigationSource.HYPERLOGUES_IN_PROGRESS_FOLLOWING: {
          hyperloguesForNavigation = await fetchFollowingInProgressHyperlogues(query, currentPage);
          break;
        }
        case HyperlogueNavigationSource.HYPERLOGUES_IN_PROGRESS_GENERAL: {
          hyperloguesForNavigation = await fetchInProgressHyperlogues(query, currentPage);
          break;
        }
        case HyperlogueNavigationSource.HYPERLOGUES_POSTED_FOLLOWING: {
          hyperloguesForNavigation = await fetchFollowingPostedHyperlogues(query, currentPage);
          break;
        }
        case HyperlogueNavigationSource.HYPERLOGUES_POSTED_GENERAL: {
          hyperloguesForNavigation = await fetchPostedHyperlogues(query, currentPage);
          break;
        }
        case HyperlogueNavigationSource.PROFILE_HYPERLOGUES_INITIATOR:
          if (profileId) {
            hyperloguesForNavigation = await getUserInitiatedHyperlogues(profileId);
          }
          break;
        case HyperlogueNavigationSource.PROFILE_HYPERLOGUES_PARTICIPANT: {
          if (profileId) {
            hyperloguesForNavigation = await getUserParticipatedHyperlogues(profileId)
          }
          break;
        }
        default:
          hyperloguesForNavigation = [];
      }
    } catch (err) {
      console.error("Error fetching navigational hyperlogues:", err);
      hyperloguesForNavigation = [];
    }

    // Some fetches return { hyperlogues, count }, others return array directly
    if ((hyperloguesForNavigation as any)?.hyperlogues) {
      hyperloguesForNavigation = (hyperloguesForNavigation as any).hyperlogues;
    }
    currentIndex = hyperloguesForNavigation.findIndex(h => h?.id === hyperlogue?.id);
  }

  return (
    <>
      {showPostRoot && hyperlogue ? (
        <InsightNav
          title="Hyperlogue Details"
          hyperlogue={hyperlogue}
          user={user}
          postRootOnly={true}
        />
      ) : null}
      <DetailHyperlogue
        user={user}
        hyperlogue={hyperlogue}
        showInsightNav={showPostRoot}
        tokens={tokens}
        source={source}
        profileId={profileId}
        hyperloguesForNavigation={hyperloguesForNavigation}
        currentIndex={currentIndex}
      />
    </>
  );
}
