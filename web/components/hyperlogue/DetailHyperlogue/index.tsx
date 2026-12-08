"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import { Separator } from "@/components/ui/separator";
import { fetchedHyperlogueType } from "@/app/(overview)/hyperlogues/[id]/page";
import { useTokenManager } from "@/app/hooks/useTokenManager";
import { HyperlogueStatus } from "@/app/lib/types/hyperlogue";
import { HyperlogueNavigationSource } from "@/app/lib/types/navigation";
import { HyperlogueCategory } from "@/app/lib/constants";
import { SupportedToken } from "@/db/schema";
import { TransactionProvider } from "@/components/TransactionProvider";
import ShareModal from "@/components/ShareModal";
import FlagModal from "@/components/FlagModal";
import { LicenseDialog } from "../LicenseDialog";
import { getCsrfHeaders } from "@/app/lib/client/csrf";
import { FlagStatus, type FlagState } from "@/app/lib/types/moderation";

// Import extracted components
import ActionBar from "./ActionBar";
import DetailHeader from "./DetailHeader";
import AuthorSection from "./AuthorSection";
import StatsBar from "./StatsBar";
import DescriptionSection from "./DescriptionSection";
import CrowdfundDetails from "./CrowdfundDetails";
import TokenExchangeDetails from "./TokenExchangeDetails";
import Timeline from "./Timeline";
import { useHyperlogueOnchain } from "./useHyperlogueOnchain";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { CircleHelp } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface DetailHyperlogueProps {
  user?: any;
  hyperlogue: fetchedHyperlogueType;
  compare?: boolean;
  showInsightNav?: boolean;
  tokens: SupportedToken[];
  source?: HyperlogueNavigationSource;
  profileId?: string;
  hyperloguesForNavigation?: any[];
  currentIndex?: number;
}

const DetailHyperlogue: React.FC<DetailHyperlogueProps> = ({
  user,
  hyperlogue,
  compare = false,
  showInsightNav = false,
  tokens,
  source,
  profileId,
  hyperloguesForNavigation = [],
  currentIndex = -1,
}) => {
  const { handleAuthError, isAuthReady } = useTokenManager();

  // UI state
  const [licenseDialogOpen, setLicenseDialogOpen] = useState(false);
  const [hasAgreedToLicense, setHasAgreedToLicense] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [flagModalOpen, setFlagModalOpen] = useState(false);
  const [isBookmarked, setIsBookmarked] = useState(hyperlogue?.isBookmarked || false);
  const [flagState, setFlagState] = useState<FlagState>({ status: null, canChange: true });
  const [isBookmarkLoading, setIsBookmarkLoading] = useState(false);
  const [contributionAmount, setContributionAmount] = useState<string>(
    hyperlogue?.participationContributionMinimum?.toString() || "0"
  );
  const [maxParticipants, setMaxParticipants] = useState<number>(hyperlogue?.maxParticipants || 0);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  // Use blockchain hook
  const {
    transactionFeePercentage,
    isZeroAddress,
    agencyFeePercentage,
    isPayoutLoading,
    payoutAmount,
    payoutToken,
    participantFee,
    handleMaxParticipantsUpdate,
  } = useHyperlogueOnchain({ hyperlogue, tokens });

  // Calculate join eligibility
  const isSubmissionDeadlinePassed = hyperlogue?.submissionDeadline ? new Date() > new Date(hyperlogue.submissionDeadline) : false;
  const shouldJoin = user?.privyId && hyperlogue &&
    hyperlogue.user?.privyId !== user.privyId &&
    !hyperlogue.submissions?.some(submission => submission.userId === user.privyId) &&
    !(hyperlogue.maxParticipants && hyperlogue.participantCount && hyperlogue.participantCount >= hyperlogue.maxParticipants) &&
    hyperlogue.status === HyperlogueStatus.PUBLISHED &&
    !isSubmissionDeadlinePassed;

  const alreadyJoined = hyperlogue?.submissions?.some(submission => submission.userId === user?.privyId) || false;
  const hasCompletedEvaluations = hyperlogue?.evaluationStatusData as boolean || false;

  // Computed values
  const isInitiator = user?.privyId === hyperlogue?.user?.privyId;
  const hyperlogueType = hyperlogue?.hyperlogueType as HyperlogueCategory || HyperlogueCategory.CROWDFUND;
  const isSubmissionPhaseEnded = hyperlogue?.submissionDeadline ? new Date() > new Date(hyperlogue.submissionDeadline) : false;
  const isConcluded = [
    HyperlogueStatus.EVALUATION_COMPLETE,
    HyperlogueStatus.COMPLETED,
    HyperlogueStatus.CANCELLED,
    HyperlogueStatus.REFUNDED,
    HyperlogueStatus.REJECTED
  ].includes(hyperlogue?.status as HyperlogueStatus || HyperlogueStatus.DRAFT);
  const isIncreaseDisabled = isSubmissionPhaseEnded || isConcluded;
  const shareUrl = typeof window !== 'undefined' ? `${window.location.origin}/hyperlogues/${hyperlogue?.id}` : '';

  // Navigation functions
  const navigateToPreviousHyperlogue = () => {
    if (currentIndex > 0) {
      const previousHyperlogue = hyperloguesForNavigation[currentIndex - 1];
      if (previousHyperlogue?.id) {
        window.location.href = `/hyperlogues/${previousHyperlogue.id}?source=${source}${profileId ? `&profileId=${profileId}` : ''}`;
      }
    }
  };

  const navigateToNextHyperlogue = () => {
    if (currentIndex < hyperloguesForNavigation.length - 1) {
      const nextHyperlogue = hyperloguesForNavigation[currentIndex + 1];
      if (nextHyperlogue?.id) {
        window.location.href = `/hyperlogues/${nextHyperlogue.id}?source=${source}${profileId ? `&profileId=${profileId}` : ''}`;
      }
    }
  };

  // Event handlers
  const handleLicenseClick = (e: React.MouseEvent) => {
    e.preventDefault();
    if (!hasAgreedToLicense) {
      setLicenseDialogOpen(true);
    }
  };

  const handleLicenseAgree = () => {
    setHasAgreedToLicense(true);
    setLicenseDialogOpen(false);
  };

  const handleLicenseRequired = () => {
    setLicenseDialogOpen(true);
  };

  const handleBookmarkToggle = async () => {
    if (!hyperlogue?.id || !isAuthReady()) return;
    setIsBookmarkLoading(true);
    try {
      const response = await fetch('/api/hyperlogue/bookmark', {
        method: 'POST',
        headers: { ...getCsrfHeaders(), 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ hyperlogueId: hyperlogue.id }),
      });
      if (response.status === 401) {
        handleAuthError();
      } else if (response.ok) {
        setIsBookmarked(!isBookmarked);
      }
    } catch (error) {
      console.error("Error toggling bookmark:", error);
    } finally {
      setIsBookmarkLoading(false);
    }
  };

  const handleMaxParticipantsChange = (value: number) => {
    if (isIncreaseDisabled) return;
    setMaxParticipants(value);
    setHasUnsavedChanges(value !== hyperlogue?.maxParticipants);
  };

  // Check bookmark and flag status
  useEffect(() => {
    const checkStatuses = async () => {
      if (!hyperlogue?.id || !user?.privyId || !isAuthReady()) return;

      try {
        const [bookmarkResponse, flagResponse] = await Promise.all([
          fetch(`/api/hyperlogue/bookmark?hyperlogueId=${hyperlogue.id}`, { credentials: 'include' }),
          fetch(`/api/hyperlogue/flag?hyperlogueId=${hyperlogue.id}`, { credentials: 'include' })
        ]);

        if (bookmarkResponse.ok) {
          const bookmarkData = await bookmarkResponse.json();
          setIsBookmarked(bookmarkData.isBookmarked);
        }

        if (flagResponse.ok) {
          const flagData: FlagState = await flagResponse.json();
          setFlagState({ status: flagData.status, canChange: flagData.canChange });
        }
      } catch (error) {
        console.error("Error checking statuses:", error);
      }
    };

    checkStatuses();
  }, [hyperlogue?.id, user?.privyId, isAuthReady]);

  return (
    <TransactionProvider>
      {(sendTransaction) => (
        <>
          {!compare && !showInsightNav && (
            <ActionBar
              isInitiator={isInitiator}
              hasUnsavedChanges={hasUnsavedChanges}
              isIncreaseDisabled={isIncreaseDisabled}
              onSubmit={() => handleMaxParticipantsUpdate(sendTransaction, maxParticipants)}
              isSubmitting={false}
              hyperlogue={hyperlogue}
              shouldJoin={shouldJoin || false}
              alreadyJoined={alreadyJoined}
              hasCompletedEvaluations={hasCompletedEvaluations}
              hasAgreedToLicense={hasAgreedToLicense}
              onLicenseRequired={handleLicenseRequired}
              contributionAmount={hyperlogueType === HyperlogueCategory.CROWDFUND ? contributionAmount : undefined}
              source={source}
              profileId={profileId}
            />
          )}

          <div className="max-w-4xl mx-auto py-8 px-4 space-y-8">
            <DetailHeader
              hyperlogue={hyperlogue}
              compare={compare}
              source={source || undefined}
              profileId={profileId}
              hyperloguesForNavigation={hyperloguesForNavigation}
              currentIndex={currentIndex}
              navigateToPreviousHyperlogue={navigateToPreviousHyperlogue}
              navigateToNextHyperlogue={navigateToNextHyperlogue}
              isPayoutLoading={isPayoutLoading}
              payoutAmount={payoutAmount}
              payoutToken={payoutToken}
              tokens={tokens}
              hyperlogueType={getHyperlogueTypeNumber(hyperlogueType)}
              isZeroAddress={isZeroAddress}
              isBookmarked={isBookmarked}
              isBookmarkLoading={isBookmarkLoading}
              handleBookmarkToggle={handleBookmarkToggle}
              isFlagged={flagState.status === FlagStatus.PENDING}
              onShare={() => setShareModalOpen(true)}
              onFlag={() => setFlagModalOpen(true)}
            />

            <DescriptionSection description={hyperlogue?.description} />

            <Separator className="my-8" />

            {!compare && (
              <section className="space-y-6">
                <h2 className="text-2xl font-semibold">Participation</h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-16">
                  <div className="space-y-6">
                    <div>
                      <p className="text-gray-500 mb-4 font-medium">
                        Number of Participants
                      </p>
                      {isInitiator ? (
                        <div className="flex gap-3">
                          {/* Minimum - Read-only input field for initiators */}
                          <div className="w-[140px]">
                            <Input
                              type="number"
                              value={hyperlogue?.minParticipants || 0}
                              placeholder="Minimum"
                              disabled
                              className="h-12 text-xl text-gray-500 bg-white border-gray-300"
                            />
                          </div>
                          {/* Maximum - Editable for initiators */}
                          <div className="w-[140px]">
                            <Input
                              type="number"
                              value={maxParticipants}
                              placeholder="Maximum"
                              onChange={(e) => handleMaxParticipantsChange(Number(e.target.value))}
                              className={`h-12 text-xl border-gray-300 ${isIncreaseDisabled ? 'text-gray-500 bg-gray-50' : 'text-gray-900'}`}
                              min={hyperlogue?.minParticipants || 7}
                              max={1000}
                              disabled={isIncreaseDisabled}
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="flex gap-3">
                          {/* Static display for non-initiators */}
                          <div className="w-[140px]">
                            <div className="text-sm text-gray-500 mb-1">Minimum</div>
                            <div className="text-xl font-semibold">{hyperlogue?.minParticipants || 0}</div>
                          </div>
                          <div className="w-[140px]">
                            <div className="text-sm text-gray-500 mb-1">Maximum</div>
                            <div className="text-xl font-semibold">{maxParticipants || "100"}</div>
                          </div>
                        </div>
                      )}
                    </div>

                    <div>
                      <p className="text-gray-500 mb-4 font-medium">
                        Number of Matches to Evaluate
                      </p>
                      <div className="w-[140px]">
                        <div className="text-xl font-semibold">{hyperlogue?.matchesToEvaluate || 5}</div>
                      </div>
                    </div>
                  </div>

                  <div className="w-[424px]">
                    <div className="flex items-center gap-2 mb-3">
                      <p className="text-gray-500 font-medium">Participation Agreement</p>
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger>
                            <CircleHelp className="h-4 w-4 text-gray-500" />
                          </TooltipTrigger>
                          <TooltipContent>
                            <p>Agreement terms for participation</p>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    </div>

                    <div className="h-12 border border-gray-300 rounded-md px-3 flex items-center bg-white">
                      <div className="flex items-center gap-3 w-full">
                        <Checkbox
                          id="cc-license"
                          checked={hasAgreedToLicense || !(shouldJoin || false)}
                          onClick={(shouldJoin || false) ? handleLicenseClick : undefined}
                          disabled={!(shouldJoin || false)}
                          className="h-6 w-6"
                        />
                        <Label
                          htmlFor="cc-license"
                          className="text-base font-semibold cursor-pointer underline text-gray-900"
                          onClick={(shouldJoin || false) ? handleLicenseClick : undefined}
                        >
                          Creative Commons Attribution 4.0 International
                        </Label>
                      </div>
                    </div>
                  </div>
                </div>

                <Separator className="my-8" />
              </section>
            )}

            {!compare && hyperlogueType === HyperlogueCategory.CROWDFUND && (
              <section className="space-y-6">
                <CrowdfundDetails
                  hyperlogue={hyperlogue}
                  isZeroAddress={isZeroAddress}
                  payoutToken={payoutToken}
                  participantFee={participantFee}
                  contributionAmount={contributionAmount}
                  shouldJoin={shouldJoin || false}
                  transactionFeePercentage={transactionFeePercentage}
                  agencyFeePercentage={agencyFeePercentage}
                  tokens={tokens}
                  onContributionChange={setContributionAmount}
                />

                <Separator className="my-8" />
              </section>
            )}

            {!compare && hyperlogueType === HyperlogueCategory.TOKEN_EXCHANGE && (
              <section className="space-y-6">
                <TokenExchangeDetails hyperlogue={hyperlogue} />

                <Separator className="my-8" />
              </section>
            )}

            {!compare && (
              <Timeline
                submissionDeadline={hyperlogue?.submissionDeadline ?? undefined}
                evaluationStartDate={hyperlogue?.evaluationStartDate ?? undefined}
                evaluationCompletionDate={hyperlogue?.evaluationCompletionDate ?? undefined}
                insightPublishingDate={hyperlogue?.insightPublishingDate ?? undefined}
                tokenRedemptionDate={hyperlogue?.tokenRedemptionDate ?? undefined}
                showTokenRedemption={hyperlogueType === HyperlogueCategory.TOKEN_EXCHANGE && Boolean(hyperlogue?.tokenRedemptionDate)}
              />
            )}
          </div>

          <ShareModal
            open={shareModalOpen}
            onOpenChange={setShareModalOpen}
            shareUrl={shareUrl}
            title="Share this Hyperlogue"
          />

          <FlagModal
            open={flagModalOpen}
            onOpenChange={setFlagModalOpen}
            hyperlogueId={hyperlogue?.id || ""}
            flagState={flagState}
            onFlagStateChange={setFlagState}
          />

          <LicenseDialog
            open={licenseDialogOpen}
            onOpenChange={setLicenseDialogOpen}
            onAgree={handleLicenseAgree}
          />
        </>
      )}
    </TransactionProvider>
  );
};

// Helper function to convert string hyperlogueType to number for legacy components
const getHyperlogueTypeNumber = (type: string): number => {
  switch (type) {
    case HyperlogueCategory.CROWDFUND:
      return 0;
    case HyperlogueCategory.FREE:
      return 1;
    case HyperlogueCategory.TOKEN_EXCHANGE:
      return 2;
    default:
      return 0;
  }
};

export default DetailHyperlogue;
