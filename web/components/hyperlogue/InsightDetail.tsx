"use client";

import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, Bookmark, Flag, Share2, FlagIcon } from "lucide-react";
import Image from "next/image";
import FeedbackSection from "@/components/FeedbackSection";
import { useRouter } from "next/navigation";
import ShareModal from "@/components/ShareModal";
import { useState, useEffect } from "react";
import Jazzicon, { jsNumberForAddress } from "react-jazzicon";
import { parseTokenAmountWithSymbol } from "@/app/lib/utils";
import { SupportedToken } from "@/db/schema";
import Link from "next/link";
import FlagModal from "../FlagModal";
import MarkdownRenderer from "@/components/MarkdownRenderer";
import { getCsrfHeaders } from "@/app/lib/client/csrf";
import { FlagStatus, type FlagState } from "@/app/lib/types/moderation";

interface Submission {
  id: string;
  hyperlogueId: string;
  title: string | null;
  description: string | null;
  mindshare: number | null;
  rewardAmount?: string | null;
  userId: string;
  user: {
    privyId: string;
    username?: string | null;
    profilePictureUrl?: string | null;
    firstName?: string | null;
    lastName?: string | null;
    displayName?: string | null;
  };
  hyperlogue: {
    id: string;
    title: string;
    description?: string | null;
    participantCount?: number | null;
    payoutTokenSymbol?: string | null;
  };
}

interface SubmissionPair {
  id: string;
  matchNumber: number;
  currentSubmission: {
    id: string;
    title: string | null;
    description: string | null;
    mindshare: number;
    user: {
      privyId: string;
      username: string | null;
      firstName: string | null;
      lastName: string | null;
      displayName: string | null;
      profilePictureUrl: string | null;
    };
  };
  otherSubmission: {
    id: string;
    title: string | null;
    description: string | null;
    mindshare: number;
    user: {
      privyId: string;
      username: string | null;
      firstName: string | null;
      lastName: string | null;
      displayName: string | null;
      profilePictureUrl: string | null;
    };
  };
  isEvaluated: boolean | null;
  evaluations: any[];
  createdAt: string | Date;
  feedbacks: {
    id: string;
    message: string | null;
    authorName: string;
    authorPicture: string | null;
    createdAt: string;
  }[];
}

interface InsightDetailProps {
  submission: Submission;
  feedbacks?: SubmissionPair[];
  tokens: SupportedToken[];
  allSubmissions: Submission[];
  currentSubmissionIndex: number;
}

export default function InsightDetail({ submission, feedbacks = [], tokens, allSubmissions, currentSubmissionIndex }: InsightDetailProps) {
  const router = useRouter();
  const { hyperlogue } = submission;
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [isBookmarkLoading, setIsBookmarkLoading] = useState(false);
  const [flagModalOpen, setFlagModalOpen] = useState(false);
  const [flagState, setFlagState] = useState<FlagState>({ status: null, canChange: true });

  // Check if the current insight is bookmarked
  const checkBookmarkStatus = async () => {
    if (!submission?.id) return;

    try {
      const response = await fetch(`/api/insight/bookmark?submissionId=${submission.id}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (response.ok) {
        const data = await response.json();
        setIsBookmarked(data.isBookmarked);
      }
    } catch (error) {
      console.error("Error checking insight bookmark status:", error);
    }
  };


  const checkFlagStatus = async () => {
    if (!hyperlogue?.id) return;

    try {
      const url = new URL("/api/hyperlogue/flag", window.location.origin);
      url.searchParams.append("hyperlogueId", hyperlogue.id);
      url.searchParams.append("flaggedInsightId", submission.id);

      const response = await fetch(url);

      if (response.ok) {
        const data: FlagState = await response.json();
        setFlagState({ status: data.status, canChange: data.canChange });
      }
    } catch (error) {
      console.error("Error checking flag status:", error);
    }
  };

  // Check bookmark status when component mounts or submission changes
  useEffect(() => {
    checkBookmarkStatus();
    checkFlagStatus();
  }, [submission?.id, hyperlogue?.id]);

  // Format author name
  const authorName = submission.user.displayName ||
    (submission.user.firstName && submission.user.lastName
      ? `${submission.user.firstName} ${submission.user.lastName}`
      : submission.user.username || "Anonymous");

  // Navigate to previous/next insight
  const navigateToPreviousInsight = () => {
    if (currentSubmissionIndex > 0) {
      const previousSubmissionId = allSubmissions[currentSubmissionIndex - 1].id;
      router.push(`/hyperlogues/${submission.hyperlogueId}/insight/details?submissionId=${previousSubmissionId}`);
    }
  };

  const navigateToNextInsight = () => {
    if (currentSubmissionIndex < allSubmissions.length - 1) {
      const nextSubmissionId = allSubmissions[currentSubmissionIndex + 1].id;
      router.push(`/hyperlogues/${submission.hyperlogueId}/insight/details?submissionId=${nextSubmissionId}`);
    }
  };

  // Share functionality
  const shareUrl = typeof window !== 'undefined'
    ? `${window.location.origin}/hyperlogues/${submission.hyperlogueId}/insight/details?submissionId=${submission.id}`
    : '';

  // Format feedbacks for the FeedbackSection component
  const formattedFeedbacks = feedbacks.map((pair) => {
    return {
      id: pair.id,
      title: `Match ${pair.matchNumber}`,
      feedbacks: pair.feedbacks || []
    };
  });

  const handleBookmarkToggle = async () => {
    if (!submission?.id) return;

    setIsBookmarkLoading(true);
    try {
      const response = await fetch('/api/insight/bookmark', {
        method: 'POST',
        headers: {
          ...getCsrfHeaders(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ submissionId: submission.id }),
      });

      if (response.ok) {
        setIsBookmarked(!isBookmarked);
      }
    } catch (error) {
      console.error("Error toggling insight bookmark:", error);
    } finally {
      setIsBookmarkLoading(false);
    }
  };

  return (
    <div className="mt-8 max-w-4xl mx-auto">
      <div className="flex items-start justify-between mb-6">
        <div className="flex items-center space-x-4 flex-1 min-w-0">
          <div className="flex-shrink-0">
            <Link href={`/profile/${submission.user.username}`}>
              <Image
                src={submission.user.profilePictureUrl || "/assets/default_profile.svg"}
                alt={submission.user.displayName || ""}
                width={84}
                height={84}
                className="rounded-full w-[84px] h-[84px] object-cover"
              />
            </Link>
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-3xl font-bold leading-tight break-words">
              {submission.title || "Untitled Submission"}
            </h1>
            <p className="text-gray-600">by {authorName}</p>
          </div>
        </div>
        <div className="text-gray-500 flex items-center space-x-2 flex-shrink-0 ml-4">
          <span className="text-lg font-medium whitespace-nowrap">
            {currentSubmissionIndex + 1} of {allSubmissions.length}
          </span>
          <ChevronLeft
            className={`h-4 w-4 ${currentSubmissionIndex === 0 ? 'text-gray-300 cursor-not-allowed' : 'cursor-pointer'}`}
            onClick={navigateToPreviousInsight}
          />
          <ChevronRight
            className={`h-4 w-4 ${currentSubmissionIndex === allSubmissions.length - 1 ? 'text-gray-300 cursor-not-allowed' : 'cursor-pointer'}`}
            onClick={navigateToNextInsight}
          />
        </div>
      </div>
      <div className="border-t-2 w-full"></div>

      <div className="mt-4 flex justify-between items-center mb-4">
        <div className="flex space-x-4">
          <span className="text-lg font-semibold">
            {submission.mindshare || 0} Mindshares
          </span>
          {submission.rewardAmount && submission.hyperlogue.payoutTokenSymbol && (
            <span className="text-lg font-semibold">
              {(() => {
                return parseTokenAmountWithSymbol(submission.rewardAmount, submission.hyperlogue.payoutTokenSymbol, tokens).toString() || "0"
              })()}
            </span>
          )}
        </div>
        <div className="flex space-x-2">
          {/* <Button
            variant="outline"
            size="icon"
            className="rounded-full border-black font-extrabold italic"
            onClick={() => router.push(`/hyperlogues/${submission.hyperlogueId}/insight/matches`)}
          >
            VS
          </Button> */}
          <Button
            variant="outline"
            size="icon"
            className={`rounded-full border-black`}
            onClick={handleBookmarkToggle}
            disabled={isBookmarkLoading}
          >
            {isBookmarked ?
              <Bookmark className="h-4 w-4 text-black fill-black" /> :
              <Bookmark className="h-4 w-4" />
            }
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="rounded-full border-black"
            onClick={() => setShareModalOpen(true)}
          >
            <Share2 className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="rounded-full border-black"
            onClick={() => setFlagModalOpen(true)}
          >
            {flagState.status === FlagStatus.PENDING ? <FlagIcon className="h-4 w-4 text-black fill-black" /> : <FlagIcon className=" h-4 w-4" />}
          </Button>
        </div>
      </div>

      <div className="border-t-2 w-full"></div>

      <div>
        <ScrollArea className="mt-6">
          <div className="space-y-4 font-normal text-xl text-gray-800">
            <div className="max-w-full" data-color-mode="light">
              {submission.description ? (
                <div className="markdown-content" data-color-mode="light">
                  <MarkdownRenderer
                    source={submission.description}
                    style={{
                      fontSize: "20px",
                      letterSpacing: "0.2px",
                      lineHeight: "36px",
                      color: "#1f2937",
                      fontFamily: "Figtree",
                      wordWrap: "break-word",
                      overflowWrap: "break-word",
                      wordBreak: "break-word",
                      maxWidth: "100%",
                      backgroundColor: "transparent",
                    }}
                  />
                </div>
              ) : (
                <p>No description provided</p>
              )}
            </div>
            {/* Images would need to be part of the submission data model */}
          </div>
        </ScrollArea>
      </div>

      <FeedbackSection matches={formattedFeedbacks} />
      <ShareModal open={shareModalOpen} onOpenChange={setShareModalOpen} shareUrl={shareUrl} />
      <FlagModal
        open={flagModalOpen}
        onOpenChange={setFlagModalOpen}
        hyperlogueId={hyperlogue.id}
        flaggedInsightId={submission.id}
        title="Report Insight"
        flagState={flagState}
        onFlagStateChange={setFlagState}
      />
    </div>
  );
}
