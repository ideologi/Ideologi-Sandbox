"use client";
import React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import HyperlogueDetailNav from "@/components/hyperlogue/HyperlogueDetailNav";
import { HyperlogueStatus } from "@/app/lib/types/hyperlogue";
import { HyperlogueNavigationSource } from "@/app/lib/types/navigation";
import { ModerationStatus } from "@/app/lib/types/moderation";

interface ActionBarProps {
  isInitiator: boolean;
  hasUnsavedChanges: boolean;
  isIncreaseDisabled: boolean;
  onSubmit: () => void;
  isSubmitting: boolean;
  hyperlogue: any;
  shouldJoin: boolean;
  alreadyJoined: boolean;
  hasCompletedEvaluations: boolean;
  hasAgreedToLicense: boolean;
  onLicenseRequired: () => void;
  contributionAmount?: string;
  source?: HyperlogueNavigationSource;
  profileId?: string;
}

const ActionBar: React.FC<ActionBarProps> = ({
  isInitiator,
  hasUnsavedChanges,
  isIncreaseDisabled,
  onSubmit,
  isSubmitting,
  hyperlogue,
  shouldJoin,
  alreadyJoined,
  hasCompletedEvaluations,
  hasAgreedToLicense,
  onLicenseRequired,
  contributionAmount,
  source,
  profileId,
}) => {
  const canJoin = shouldJoin && hyperlogue?.moderationStatus !== ModerationStatus.ISSUE_CONFIRMED;

  const joinHref = contributionAmount
    ? `/hyperlogues/${hyperlogue.id}/join?contribution=${encodeURIComponent(contributionAmount)}`
    : `/hyperlogues/${hyperlogue.id}/join`;

  const handleJoinClick = (e: React.MouseEvent) => {
    if (!hasAgreedToLicense) {
      e.preventDefault();
      onLicenseRequired();
      return;
    }
  };
  return (
    <header className="sticky top-0 h-[59px] z-40 flex items-center justify-between border-b border-gray-200 bg-white">
      <HyperlogueDetailNav
        showSubmitButton={isInitiator && hasUnsavedChanges && !isIncreaseDisabled}
        onSubmit={onSubmit}
        isSubmitting={isSubmitting}
        isInitiator={isInitiator}
        source={source}
        profileId={profileId}
      />

      {hyperlogue && (hyperlogue.isPayoutRootPosted && (hyperlogue.status === HyperlogueStatus.EVALUATION_COMPLETE || hyperlogue.status === HyperlogueStatus.COMPLETED) ? (
        <Link href={`/hyperlogues/${hyperlogue.id}/posted`}>
          <Button className="mx-4" variant="default">
            View Results
          </Button>
        </Link>
      ) : alreadyJoined ? (
        hyperlogue.status === HyperlogueStatus.PUBLISHED && !shouldJoin ? (
          <Button className="mx-4" variant="outline" disabled>
            Joined
          </Button>
        ) : (
          hyperlogue.status === HyperlogueStatus.EVALUATING && !hasCompletedEvaluations ? (
            <Link href={`/hyperlogues/${hyperlogue.id}/evaluation`}>
              <Button className="mx-4" variant="default">
                Evaluate
              </Button>
            </Link>
          ) : hyperlogue.status === HyperlogueStatus.EVALUATING && hasCompletedEvaluations && (
            <Button className="mx-4" variant="outline" disabled>
              <span className="text-gray-500">Evaluated</span>
            </Button>
          )
        )
      ) : canJoin ? (
        <>
          {hasAgreedToLicense ? (
            <Link href={joinHref}>
              <Button className="mx-4" variant="default">Join Hyperlogue</Button>
            </Link>
          ) : (
            <Button 
              className="mx-4" 
              variant="outline"
              onClick={handleJoinClick}
            >
              Agreement
            </Button>
          )}
        </>
      ) : null)}
    </header>
  );
};

export default ActionBar;
