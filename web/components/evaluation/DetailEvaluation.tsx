"use client";

import React, { useEffect, useState } from "react";
import { format } from "date-fns";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Share2, Bookmark, Flag, FlagIcon } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import MarkdownRenderer from "@/components/MarkdownRenderer";
import { Separator } from "@/components/ui/separator";
import { EvaluationPair } from "@/app/(overview)/hyperlogues/[id]/evaluation/page";
import ShareModal from "@/components/ShareModal";
import FlagModal from "../FlagModal";
import { useSearchParams } from "next/navigation";
import { getCsrfHeaders } from "@/app/lib/client/csrf";
import { FlagStatus, type FlagState } from "@/app/lib/types/moderation";

interface DetailEvaluationProps {
  pair: EvaluationPair;
  selectedSide: 'left' | 'right';
}

const DetailEvaluation = ({
  pair,
  selectedSide = 'left',
}: DetailEvaluationProps) => {
  // State for share modal
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [flagModalOpen, setFlagModalOpen] = useState(false);
  const [flagState, setFlagState] = useState<FlagState>({ status: null, canChange: true });
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [isBookmarkLoading, setIsBookmarkLoading] = useState(false);

  // Get the current URL for sharing
  const shareUrl = typeof window !== 'undefined'
    ? `${window.location.origin}/hyperlogues/${pair.hyperlogueId}/evaluation?pairId=${pair.id}&side=${selectedSide}`
    : '';

  // Get the selected submission based on the side
  const selectedSubmission = selectedSide === 'left'
    ? pair.submission1
    : pair.submission2;

  const checkFlagStatus = async () => {
    if (!pair?.hyperlogueId) return;

    try {
      const url = new URL("/api/hyperlogue/flag", window.location.origin);
      url.searchParams.append("hyperlogueId", pair.hyperlogueId);
      url.searchParams.append("flaggedInsightId", selectedSubmission.id);

      const response = await fetch(url);

      if (response.ok) {
        const data: FlagState = await response.json();
        setFlagState({ status: data.status, canChange: data.canChange });
      }
    } catch (error) {
      console.error("Error checking flag status:", error);
    }
  };

  const checkBookmarkStatus = async () => {
    if (!pair?.hyperlogueId) return;

    try {
      const response = await fetch(`/api/hyperlogue/bookmark?hyperlogueId=${pair.hyperlogueId}`, {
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
      console.error("Error checking bookmark status:", error);
    }
  };

  const handleBookmarkToggle = async () => {
    if (!pair?.hyperlogueId) return;

    setIsBookmarkLoading(true);
    try {
      const response = await fetch('/api/hyperlogue/bookmark', {
        method: 'POST',
        headers: {
          ...getCsrfHeaders(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ hyperlogueId: pair.hyperlogueId }),
      });

      if (response.ok) {
        setIsBookmarked(!isBookmarked);
      }
    } catch (error) {
      console.error("Error toggling bookmark:", error);
    } finally {
      setIsBookmarkLoading(false);
    }
  };

  useEffect(() => {
    checkBookmarkStatus();
  }, [pair?.hyperlogueId]);

  useEffect(() => {
    if (!selectedSubmission?.id) return;
    setFlagState({ status: null, canChange: true });
    checkFlagStatus();
  }, [pair?.hyperlogueId, selectedSubmission?.id]);

  // If selected submission is undefined, show error message
  if (!selectedSubmission) {
    return (
      <div className="max-w-4xl mx-auto py-4 px-4 space-y-6">
        <div className="text-gray-500">Selected submission not available.</div>
      </div>
    );
  }

  // Check if pair data is valid
  if (!pair || !pair.submission1 || !pair.submission2) {
    return (
      <div className="max-w-4xl mx-auto py-4 px-4 space-y-6">
        <div className="text-gray-500">No evaluation data available.</div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto py-4 px-4 space-y-6">
      {/* Header Section */}
      <div className="mb-6">
        <div className="flex items-center justify-between mt-4">
          <h1 className="text-4xl font-bold break-words overflow-wrap break-word max-w-full">
            {selectedSubmission.title || "Evaluation Submission"}
          </h1>
        </div>

        {/* Stats Bar */}
        <div className="flex items-center justify-between py-2 border-b border-gray-200 font-semibold">
          <div className="flex gap-8">
          </div>
          <div className="flex gap-2 items-center">
            <Button
              variant="outline"
              size="icon"
              className="rounded-full border-black"
              onClick={handleBookmarkToggle}
            >
              {isBookmarked ? <Bookmark className="h-4 w-4 text-black fill-black" /> : <Bookmark className="h-4 w-4" />}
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
      </div>

      {/* Description */}
      {!selectedSubmission.description ? (
        <div className="text-gray-500">No content provided.</div>
      ) : (
        <ScrollArea className="h-fit mb-8 w-full max-w-full">
          <div className="max-w-full markdown-content" data-color-mode="light">
            <MarkdownRenderer
              source={selectedSubmission.description || "No content provided."}
              style={{
                fontSize: "20px",
                letterSpacing: "0.2px",
                lineHeight: "36px",
                color: "#4D566C",
                fontFamily: "Figtree",
                wordWrap: "break-word",
                overflowWrap: "break-word",
                wordBreak: "break-word",
                maxWidth: "100%",
                backgroundColor: "transparent"
              }}
            />
          </div>
        </ScrollArea>
      )}

      {/* Share Modal */}
      <ShareModal
        open={shareModalOpen}
        onOpenChange={setShareModalOpen}
        shareUrl={shareUrl}
        title={`Share this evaluation: ${selectedSubmission.title || "Evaluation Submission"}`}
      />

      <FlagModal
        open={flagModalOpen}
        onOpenChange={setFlagModalOpen}
        hyperlogueId={pair.hyperlogueId}
        flaggedInsightId={selectedSubmission.id}
        title="Report Insight"
        flagState={flagState}
        onFlagStateChange={setFlagState}
      />
    </div>
  );
};

export default DetailEvaluation;
