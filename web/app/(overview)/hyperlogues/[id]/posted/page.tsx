import { Metadata } from "next";
import InPageNav from "@/app/ui/InPageNav";
import { HyperlogueHeader } from "@/components/HyperlogueHeader";
import { Insights } from "@/components/hyperlogue/Insights";
import { ArrowUpDown } from "lucide-react";
import { getHyperlogueById, getHyperlogueSubmissions } from "@/app/lib/query/insight";
import { getTokens } from "@/app/lib/query/token";
import { notFound } from "next/navigation";
import { fetchUser } from "@/app/lib/data";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import InsightDetailHeader from "@/app/ui/insight/InsightDetailHeader";

export const metadata: Metadata = {
  title: "Hyperlogue Insights",
};

export const dynamic = "force-dynamic";
export default async function Page(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const id = params.id;

  try {
    // Fetch all data in parallel for better performance
    const [hyperlogue, user, rawSubmissions, tokens] = await Promise.all([
      getHyperlogueById(id),
      fetchUser(),
      getHyperlogueSubmissions(id),
      getTokens()
    ]);

    // Process submissions to ensure no null usernames
    const submissions = rawSubmissions.map(sub => ({
      ...sub,
      user: {
        ...sub.user,
        username: sub.user.username || sub.user.privyId // Fallback username if null
      }
    }));

    // Check if the current user has a submission
    let userSubmission = null;
    if (user) {
      userSubmission = submissions.find(sub => sub.user.privyId === user.privyId);
    }

    if (!hyperlogue.isPayoutRootPosted && hyperlogue.hyperlogueType !== "free") {
      return notFound();
    }

    return (
      <>
        <InsightDetailHeader
          title="Final Results"
          hyperlogueId={id}
          userSubmissionId={userSubmission?.id}
        />
        <div className="p-6">
          <HyperlogueHeader
            title={hyperlogue.title}
            subtitle={hyperlogue.description || ""}
            authorImage={hyperlogue.user.profilePictureUrl || "/assets/default_profile.svg"}
            authorId={hyperlogue.user.privyId}
            stats={{
              participants: hyperlogue.participantCount || 0,
              crowdfund: hyperlogue.payoutAmount && hyperlogue.payoutTokenSymbol
                ? `${hyperlogue.payoutAmount} ${hyperlogue.payoutTokenSymbol}`
                : "0",
              completionDate: hyperlogue.insightPublishingDate
                ? new Date(hyperlogue.insightPublishingDate).getTime()
                : 0,
            }}
            showHeader={true}
            deadlinetext="Insight Publishing Date"
            truncateDescription={true}
          />
          <div className="flex justify-between my-4 mt-8">
            <ArrowUpDown className="text-black h-8 w-8" />
            <ArrowUpDown className="text-black h-8 w-8" />
          </div>
          <Insights
            hyperlogueId={id}
            submissions={submissions}
            tokenSymbol={hyperlogue.payoutTokenSymbol || undefined}
            truncateDescriptions={true}
            tokens={tokens}
          />
        </div>
      </>
    );
  } catch (error) {
    console.error("Error loading hyperlogue:", error);
    return notFound();
  }
}
