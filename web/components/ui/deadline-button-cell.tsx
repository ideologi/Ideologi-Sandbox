"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import clsx from "clsx";
import ActivityRunning from "@/components/ui/activity-running";
import { formatDate } from "@/app/lib/utils";
import { HyperloguePageStage, HyperlogueStatus } from "@/app/lib/constants";
import { HyperlogueNavigationSource } from "@/app/lib/types/navigation";
import { differenceInHours, differenceInDays } from "date-fns";

interface DeadlineButtonCellProps {
  hyperlogue: any;
  index: number;
  status?: HyperloguePageStage;
  navigationSource?: HyperlogueNavigationSource;
}

export default function DeadlineButtonCell({
  hyperlogue,
  index,
  status,
  navigationSource,
}: DeadlineButtonCellProps) {
  const [isHovered, setIsHovered] = useState(false);

  const currentTime = new Date();
  const submissionDeadline = new Date(hyperlogue.submissionDeadline);
  const hasJoined = hyperlogue.submissions?.some((submission: any) => submission.userId === hyperlogue.currentUserId);
  const isInitiator = hyperlogue.user?.privyId === hyperlogue.currentUserId;
  const isParticipant = hyperlogue.isParticipant;

  // Function to determine deadline color based on time remaining
  const getDeadlineColor = (deadline: Date) => {
    const hoursRemaining = differenceInHours(deadline, currentTime);
    const daysRemaining = differenceInDays(deadline, currentTime);

    // If deadline has passed (negative values), show black
    if (hoursRemaining < 0) {
      return { color: "black", textColor: "text-black" }; // Black   - expired
    } else if (hoursRemaining <= 1) {
      return { color: "rgb(239 68 68)", textColor: "text-red-500" }; // Red - 1hr remaining
    } else if (daysRemaining <= 1) {
      return { color: "rgb(234 179 8)", textColor: "text-yellow-500" }; // Yellow - 1 day remaining
    } else {
      return { color: "black", textColor: "text-black" }; // Black - else
    }
  };

  // Get the appropriate deadline based on status
  const getRelevantDeadline = () => {
    if (status === HyperloguePageStage.POSTED) {
      return new Date(hyperlogue.insightPublishingDate ?? "");
    } else if (status === HyperloguePageStage.IN_PROGRESS) {
      return new Date(hyperlogue.evaluationCompletionDate ?? "");
    } else {
      return new Date(hyperlogue.submissionDeadline ?? "");
    }
  };

  const relevantDeadline = getRelevantDeadline();
  const { color, textColor } = getDeadlineColor(relevantDeadline);

  const deadlineDisplay = (
    <div className="flex items-center space-x-2">
      <ActivityRunning
        color={color}
        className="h-5 w-5"
      />
      <span className={clsx("font-medium", textColor)}>
        {status === HyperloguePageStage.POSTED
          ? formatDate(hyperlogue.insightPublishingDate ?? "")
          : status === HyperloguePageStage.IN_PROGRESS
            ? formatDate(hyperlogue.evaluationCompletionDate ?? "")
            : formatDate(hyperlogue.submissionDeadline ?? "")}
      </span>
    </div>
  );

  // Function to get the appropriate button
  const getActionButton = () => {
    switch (status) {
      case HyperloguePageStage.IN_PROGRESS:
        if (hyperlogue.user?.privyId === hyperlogue.currentUserId || !isParticipant) {
          return (
            <Link
              href={`/hyperlogues/${hyperlogue.id}?source=${navigationSource}`}
              className="block"
            >
              <Button
                variant="outline"
                className="w-full border-2 border-black text-black"
                textBold
              >
                Details
              </Button>
            </Link>
          );
        } else if (isParticipant && hyperlogue.status === HyperlogueStatus.EVALUATING && !hyperlogue.isEvaluated) {
          return (
            <Link
              href={`/hyperlogues/${hyperlogue.id}/evaluation?source=${navigationSource}`}
              className="block"
            >
              <Button
                variant="outline"
                className="w-full border-2 border-black text-black"
                textBold
              >
                Evaluate
              </Button>
            </Link>
          );
        } else if (isParticipant && hyperlogue.status === HyperlogueStatus.EVALUATING && hyperlogue.isEvaluated) {
          return (
            <Link
              href={`/hyperlogues/${hyperlogue.id}/evaluation?source=${navigationSource}`}
              className="block"
            >
              <Button
                variant="outline"
                className="w-full border-2 border-black text-black"
                textBold
                disabled
              >
                Evaluated
              </Button>
            </Link>
          );
        }
        return null;
      case HyperloguePageStage.POSTED:
        if ((hyperlogue.status === HyperlogueStatus.EVALUATION_COMPLETE || hyperlogue.status === HyperlogueStatus.COMPLETED) 
            && hyperlogue.user?.privyId === hyperlogue.currentUserId && !hyperlogue.isPayoutRootPosted) {
          return (
            <Link
              href={`/hyperlogues/${hyperlogue.id}?post=true&source=${navigationSource}`}
              className="block"
            >
              <Button
                variant="outline"
                className="w-full border-2 border-black text-black"
                textBold
              >
                Post Results
              </Button>
            </Link>
          );
        }
        if (hyperlogue.isPayoutRootPosted) {
          return (
            <Link
              href={`/hyperlogues/${hyperlogue.id}/posted?source=${navigationSource}`}
              className="block"
            >
              <Button
                variant="outline"
                className="w-full border-2 border-black text-black"
                textBold
              >
                View Results
              </Button>
            </Link>
          );
        } else {
          return (
            <Link
              href={`/hyperlogues/${hyperlogue.id}?source=${navigationSource}`}
              className="block"
            >
              <Button
                variant="outline"
                className="w-full border-2 border-black text-black"
                textBold
              >
                Details
              </Button>
            </Link>
          );
        }
      default:
        if (currentTime < submissionDeadline && !isInitiator) {
          if (hasJoined) {
            return (
              <Link
                href={`/hyperlogues/${hyperlogue.id}/insight?source=${navigationSource}`}
                className="block"
              >
                <Button
                  variant="outline"
                  className="w-full border-2 border-black text-black"
                  textBold
                >
                  View Insight
                </Button>
              </Link>
            );
          }
          return (
            <Link href={`/hyperlogues/${hyperlogue.id}?join=true&source=${navigationSource}`} className="block">
              <Button
                variant="outline"
                className="w-full border-2 border-black text-black"
                textBold
              >
                Join
              </Button>
            </Link>
          );
        }
        return null;
    }
  };

  const actionButton = getActionButton();

  return (
    <div
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className="w-full"
    >
      {!isHovered || !actionButton ? deadlineDisplay : actionButton}
    </div>
  );
}
