import { Metadata } from "next";
import { HyperlogueHeader } from "@/components/HyperlogueHeader";
import InsightDetail from "@/components/hyperlogue/InsightDetail";
import InsightNav from "@/app/ui/insight/insightNav";
import { notFound, redirect } from "next/navigation";
import { getHyperlogueById, getSubmissionById, getHyperlogueSubmissions } from "@/app/lib/query/insight";
import { getSubmissionFeedbacks } from "@/app/lib/actions/submission";
import { fetchUser } from "@/app/lib/data";
import { getHyperlogueDetailsMulticall } from "@/app/lib/server/hyperlogues";
import { getTokens } from "@/app/lib/query/token";
import { findTokenByAddress } from "@/app/lib/utils";
import { formatUnits } from "viem";

export const metadata: Metadata = {


  title: "Insight Details",
};

export const dynamic = "force-dynamic";
export default async function Page(
  props: {
    params: Promise<{ id: string }>,
    searchParams: Promise<{ submissionId?: string }>
  }
) {
  const { submissionId } = await props.searchParams;
  const params = await props.params;
  const hyperlogueId = params.id;

  // Redirect if no submissionId is provided
  if (!submissionId) {
    redirect(`/hyperlogues/${hyperlogueId}/posted`);
  }

  try {
    // Fetch all data in parallel for better performance
    const [hyperlogue, submission, pairData, user, hyperlogueDetails, tokens, allSubmissions] = await Promise.all([
      getHyperlogueById(hyperlogueId),
      getSubmissionById(submissionId),
      getSubmissionFeedbacks(submissionId),
      fetchUser(),
      getHyperlogueDetailsMulticall([hyperlogueId]),
      getTokens(),
      getHyperlogueSubmissions(hyperlogueId)
    ]);

    const allSubmissionsWithHyperlogue = allSubmissions.map(sub => ({
      ...sub,
      hyperlogue: {
        id: hyperlogue.id,
        title: hyperlogue.title,
        description: hyperlogue.description,
        participantCount: hyperlogue.participantCount,
        payoutTokenSymbol: hyperlogue.payoutTokenSymbol,
      },
    }));

    const currentSubmissionIndex = allSubmissionsWithHyperlogue.findIndex(s => s.id === submissionId);

    const onchainPayoutAmount = hyperlogueDetails?.[0]?.result?.payoutAmount ?? 0n;
    const payoutDecimals =
      hyperlogue.payoutTokenDecimals ??
      findTokenByAddress(tokens, hyperlogue.payoutToken ?? "")?.decimals ??
      18;
    const formattedPrize = `${formatUnits(onchainPayoutAmount, payoutDecimals)} ${hyperlogue.payoutTokenSymbol ?? ""}`.trim();

    return (
      <>
        <InsightNav title="Insight Details" hyperlogue={hyperlogue} user={user} submissionId={submissionId} claimOnly={true} showInsightMatches={true} />
        <div className="p-6">
          <HyperlogueHeader
            title={hyperlogue.title}
            subtitle={hyperlogue.description || ""}
            authorId={hyperlogue.user?.privyId || ""}
            authorImage={hyperlogue.user?.profilePictureUrl || "/assets/default_profile.svg"}
            stats={{
              participants: hyperlogue.participantCount || 0,
              crowdfund: formattedPrize,
              completionDate: hyperlogue.insightPublishingDate
                ? new Date(hyperlogue.insightPublishingDate).getTime()
                : 0,
            }}
            truncateDescription={true}
            deadlinetext="Insight Publishing Date"
          />

          <InsightDetail
            submission={submission}
            feedbacks={pairData}
            tokens={tokens}
            allSubmissions={allSubmissionsWithHyperlogue}
            currentSubmissionIndex={currentSubmissionIndex}
          />
        </div>
      </>
    );
  } catch (error) {
    console.error("Error loading insight details:", error);
    notFound();
  }
}
