"use client";

import React from "react";
import Link from "next/link";
import { tokenUtils } from "@/app/lib/tokenHelpers";
import Jazzicon, { jsNumberForAddress } from "react-jazzicon";
import { parseTokenAmountWithSymbol, stripMarkdown } from "@/app/lib/utils";
import { SupportedToken } from "@/db/schema";
import Image from "next/image";

interface Submission {
  id: string;
  title: string | null;
  description: string | null;
  mindshare: number | null;
  rewardAmount?: string | null;
  userId: string;
  hyperlogueId: string;
  user: {
    privyId: string;
    username: string;
    profilePictureUrl?: string | null;
    firstName?: string | null;
    lastName?: string | null;
    displayName?: string | null;
  };
}

interface InsightItemProps {
  number: number;
  id: string;
  hyperlogueId: string;
  title: string;
  author: string;
  username: string;
  avatarUrl: string;
  description: string;
  mindshares: number;
  rewardAmount?: string;
  tokenSymbol?: string;
  truncateDescription?: boolean;
  tokens: SupportedToken[];
}

const InsightItem = ({
  number,
  id,
  hyperlogueId,
  title,
  author,
  username,
  avatarUrl,
  description,
  mindshares,
  rewardAmount,
  tokenSymbol,
  truncateDescription = false,
  tokens,
}: InsightItemProps) => {
  // Format reward amount if available

  const formattedReward = React.useMemo(() => {
    if (!rewardAmount || !tokenSymbol) return undefined;

    // Use parseTokenAmount function to format the reward amount
    const formattedAmount = parseTokenAmountWithSymbol(rewardAmount, tokenSymbol, tokens);
    return formattedAmount;
  }, [rewardAmount, tokenSymbol, tokens]);

  return (
    <Link href={`/hyperlogues/${hyperlogueId}/insight/details?submissionId=${id}`} className="block">
      <div className="rounded-md p-4 sm:p-6 flex items-start gap-3 sm:gap-4 hover:bg-ideologiHoverGray cursor-pointer border-2">
        {/* Number */}
        <div className="text-xl sm:text-2xl font-bold text-gray-900 mt-1 flex-shrink-0 w-6">{number}</div>

        {/* Avatar and Text Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start gap-3">
            <Link href={`/profile/${username}`} className="flex-shrink-0" onClick={(e) => e.stopPropagation()}>
              <Image
                src={avatarUrl || "/assets/default_profile.svg"}
                onError={(e) => (e.currentTarget.src = "/assets/default_profile.svg")}
                alt={author || ""}
                width={84}
                height={84}
                className="rounded-full w-12 h-12 sm:w-[84px] sm:h-[84px] object-cover"
              />
            </Link>

            <div className="flex-1 min-w-0">
              <h3 className="text-base sm:text-xl font-bold text-gray-900">{title}</h3>
              <p className="text-gray-600 text-sm mt-0.5">
                {truncateDescription ? (
                  <span className="line-clamp-1">{stripMarkdown(description)}</span>
                ) : (
                  stripMarkdown(description)
                )}
              </p>
              {/* Stats inline on mobile, hidden on desktop (shown separately) */}
              <div className="flex items-center gap-4 mt-2 sm:hidden text-gray-900">
                <span className="font-bold text-sm">{mindshares.toLocaleString()} Mindshares</span>
                {formattedReward && <span className="font-bold text-sm">{formattedReward}</span>}
              </div>
            </div>
          </div>
        </div>

        {/* Stats — desktop only */}
        <div className="hidden sm:flex items-center gap-6 text-gray-900 flex-shrink-0">
          <div className="font-bold">
            {mindshares.toLocaleString()} Mindshares
          </div>
          {formattedReward && <div className="font-bold">{formattedReward}</div>}
        </div>
      </div>
    </Link>
  );
};

interface InsightsProps {
  hyperlogueId: string;
  submissions: Submission[];
  tokenSymbol?: string;
  truncateDescriptions?: boolean;
  tokens: SupportedToken[];
}

export const Insights = ({
  hyperlogueId,
  submissions,
  tokenSymbol,
  truncateDescriptions = false,
  tokens
}: InsightsProps) => {
  if (!submissions || submissions.length === 0) {
    return (
      <div className="text-center p-8 border rounded-md">
        <p className="text-gray-500">No insights available for this hyperlogue.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {submissions.map((submission, index) => {
        // Format author name
        const authorName = submission.user.displayName ||
          (submission.user.firstName && submission.user.lastName
            ? `${submission.user.firstName} ${submission.user.lastName}`
            : submission.user.username || "Anonymous");

        // Format avatar URL
        const avatarUrl = submission.user.profilePictureUrl || "/assets/default_profile.svg";

        return (
          <InsightItem
            key={submission.id}
            number={index + 1}
            id={submission.id}
            hyperlogueId={submission.hyperlogueId}
            title={submission.title || "Untitled Submission"}
            author={authorName}
            username={submission.user.username}
            avatarUrl={avatarUrl}
            description={submission.description || "No description provided"}
            mindshares={submission.mindshare || 0}
            rewardAmount={submission.rewardAmount || undefined}
            tokenSymbol={tokenSymbol}
            truncateDescription={truncateDescriptions}
            tokens={tokens}
          />
        );
      })}
    </div>
  );
};
