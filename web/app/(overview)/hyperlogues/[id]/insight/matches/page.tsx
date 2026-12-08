import { Metadata } from "next";
import InPageNav from "@/app/ui/InPageNav";
import { HyperlogueHeader } from "@/components/HyperlogueHeader";
import InsightCompare from "@/components/hyperlogue/InsightCompare";
import { getHyperlogueById, getSubmissionById, getUserEvaluationPairs } from "@/app/lib/query/insight";
import { redirect, notFound } from "next/navigation";
import { fetchUser } from "@/app/lib/data";
import ContentPushDownWrapper from "@/components/ContentPushDownWrapper";

export const metadata: Metadata = {


  title: "Hyperlogue Insight Matches",
};

export const dynamic = "force-dynamic";
export default async function Page(props: { params: Promise<{ id: string }>, searchParams: Promise<{ submissionId?: string }> }) {
  const params = await props.params;
  const { submissionId } = await props.searchParams;
  const hyperlogueId = params.id;

  let isInitiator = false;

  if (!submissionId) {
    redirect(`/hyperlogues/${hyperlogueId}/posted`);
  }

  const [submission, user, hyperlogue] = await Promise.all([
    getSubmissionById(submissionId),
    fetchUser(),
    getHyperlogueById(hyperlogueId)
  ]);

  try {
    // Get current user from Privy token
    // const payload = await validatePrivyToken().catch(() => null);

    if (!submission || !user || !hyperlogue) {
      return notFound();
    }

    if (user?.privyId && user.privyId === hyperlogue.userId) {
      isInitiator = true;
    }

    // Fetch hyperlogue data
    const evaluationPairs = await getUserEvaluationPairs(hyperlogueId, submission.user.privyId);

    // Fetch only evaluation pairs that include the user's submissions

    if (!hyperlogue.isPayoutRootPosted) {
      return notFound();
    }

    // Format stats for the header
    const stats = {
      participants: hyperlogue.participantCount || 0,
      crowdfund: hyperlogue.payoutAmount && hyperlogue.payoutTokenSymbol
        ? `${parseFloat(hyperlogue.payoutAmount).toLocaleString()} ${hyperlogue.payoutTokenSymbol}`
        : 'N/A',
      completionDate: hyperlogue.insightPublishingDate
        ? new Date(hyperlogue.insightPublishingDate).getTime()
        : 0,
    };

    const authorImageUrl = hyperlogue.user?.profilePictureUrl || '/assets/default_profile.svg';

    return (
      <>
        <ContentPushDownWrapper />
        <div className="border-b">
          <InPageNav title="My Insight Matches" />
        </div>
        <div className="p-6">
          <HyperlogueHeader
            title={hyperlogue.title}
            subtitle={hyperlogue.description || ""}
            authorId={hyperlogue.user?.privyId || ""}
            authorImage={authorImageUrl}
            stats={stats}
            truncateDescription={true}
            deadlinetext="Insight Publishing Date"
          />
          {evaluationPairs.length > 0 ? (
            <InsightCompare
              evaluationPairs={evaluationPairs}
              hyperlogueId={hyperlogueId}
            />
          ) : (
            <div className="mt-6 p-4 border rounded-lg bg-gray-50 text-center">
              <p className="text-gray-600">
                No evaluation pairs found that include your submissions. You may not have submitted content for this hyperlogue yet.
              </p>
            </div>
          )}
        </div>
      </>
    );
  } catch (error) {
    console.error("Error fetching hyperlogue data:", error);
    notFound();
  }
}
