/**
 * DraftActionsSection Component
 *
 * Extracted from HyperlogueCreationForm.tsx with ZERO modifications
 * Handles draft dialog and cancel button functionality
 */

import React from "react";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";
import { UseFormReturn, UseFormReset } from "react-hook-form";
import { useToast } from "@/components/ui/use-toast";
import { DraftHyperlogueDialog } from "../../DraftHyperlogueDialog";
import {
  HyperlogueFormData,
  HyperlogueStatus,
} from "@/app/lib/types/hyperlogue";
import { HyperlogueCategory } from "@/app/lib/constants";
import { DEFAULT_HOUR_OFFSET } from "@/app/lib/constants";
import { SupportedToken } from "@/db/schema";
import { getMinimumMaxParticipantsForType } from "../utils";

interface DraftActionsSectionProps {
  form: UseFormReturn<HyperlogueFormData>;
  reset: UseFormReset<HyperlogueFormData>;
  storedFormData: Partial<HyperlogueFormData> | null;
  supportedTokens: SupportedToken[];
  defaultToken: string;
  minDateTime: Date;
  minimumMaxParticipants: { funded: number; unfunded: number; tokenExchange: number };
  updateFormData: (data: Partial<HyperlogueFormData>) => void;
  resetForm: () => void;
  runStaleDataValidation?: () => Promise<{
    isValid: boolean;
    corrections: string[];
    errors: string[];
  }>;
}

export const DraftActionsSection: React.FC<DraftActionsSectionProps> = ({
  form,
  reset,
  storedFormData,
  supportedTokens,
  defaultToken,
  minDateTime,
  minimumMaxParticipants,
  updateFormData,
  resetForm,
  runStaleDataValidation,
}) => {
  const router = useRouter();
  const { toast } = useToast();

  // Get type-specific minimum for draft loading
  const getTypeSpecificMinimum = (hyperlogueType: string) => 
    getMinimumMaxParticipantsForType(minimumMaxParticipants, hyperlogueType);

  return (
    <div className="flex gap-2">
      <DraftHyperlogueDialog
        onSelectDraft={async (draft: any) => {
          // Find the token from supported tokens
          const foundToken = draft.payoutTokenSymbol
            ? supportedTokens.find(
                (t) =>
                  t.symbol === draft.payoutTokenSymbol ||
                  t.id === draft.payoutTokenSymbol,
              )
            : null;

          // Update form with selected draft's data
          reset({
            ...form.getValues(),
            inquest: draft.title || "",
            description: draft.description || "",
            hyperlogueType:
              (draft.hyperlogueType as HyperlogueCategory) ||
              HyperlogueCategory.CROWDFUND,
            minParticipants: draft.minParticipants || 7,
            matchesToEvaluate: draft.matchesToEvaluate || 3,
            licenses: storedFormData?.licenses || [],
            financials: {
              token: foundToken?.id || defaultToken,
              initiatorContribution:
                draft.initiatorContribution || draft.payoutAmount
                  ? String(draft.payoutAmount)
                  : "0",
              participationContribution:
                draft.participationContributionMinimum || "0",
              agencyFee: draft.agencyFeePercentage || "0",
              payoutToken: foundToken?.id || defaultToken,
              payoutAmount: draft.payoutAmount
                ? String(draft.payoutAmount)
                : "0",
              payoutTokenDecimals: foundToken?.decimals,
              // Token Exchange fields
              participationToken: draft.participationToken || "",
              participationTokenDecimals:
                draft.participationTokenDecimals || undefined,
              participationTokenSymbol: draft.participationTokenSymbol || "",
              participationContributionAmount:
                draft.participationContributionAmount || "0",
              initiatorToken: draft.initiatorToken || "",
              initiatorTokenDecimals: draft.initiatorTokenDecimals || undefined,
              initiatorTokenSymbol: draft.initiatorTokenSymbol || "",
            },
            schedule: storedFormData?.schedule || {
              submissionPeriod: {
                date: new Date(
                  Math.max(new Date().getTime(), minDateTime.getTime()),
                ),
                time: new Date(
                  Math.max(new Date().getTime(), minDateTime.getTime()),
                ),
              },
              evaluationStart: {
                date: new Date(
                  Math.max(
                    new Date().getTime() + DEFAULT_HOUR_OFFSET * 60 * 60 * 1000,
                    minDateTime.getTime(),
                  ),
                ),
                time: new Date(
                  Math.max(
                    new Date().getTime() + DEFAULT_HOUR_OFFSET * 60 * 60 * 1000,
                    minDateTime.getTime(),
                  ),
                ),
              },
              evaluationEnd: {
                date: new Date(
                  Math.max(
                    new Date().getTime() +
                      2 * DEFAULT_HOUR_OFFSET * 60 * 60 * 1000,
                    minDateTime.getTime(),
                  ),
                ),
                time: new Date(
                  Math.max(
                    new Date().getTime() +
                      2 * DEFAULT_HOUR_OFFSET * 60 * 60 * 1000,
                    minDateTime.getTime(),
                  ),
                ),
              },
              insightPublishing: {
                date: new Date(
                  Math.max(
                    new Date().getTime() +
                      3 * DEFAULT_HOUR_OFFSET * 60 * 60 * 1000,
                    minDateTime.getTime(),
                  ),
                ),
                time: new Date(
                  Math.max(
                    new Date().getTime() +
                      3 * DEFAULT_HOUR_OFFSET * 60 * 60 * 1000,
                    minDateTime.getTime(),
                  ),
                ),
              },
            },
            status: HyperlogueStatus.UNPUBLISHED,
          });

          // Get the same token we found above
          const tokenForUpdate = draft.payoutTokenSymbol
            ? supportedTokens.find(
                (t) =>
                  t.symbol === draft.payoutTokenSymbol ||
                  t.id === draft.payoutTokenSymbol,
              )
            : null;

          // Update stored form data
          updateFormData({
            inquest: draft.title || "",
            description: draft.description || "",
            hyperlogueType:
              (draft.hyperlogueType as HyperlogueCategory) ||
              HyperlogueCategory.CROWDFUND,
            minParticipants: draft.minParticipants || 7,
            maxParticipants: draft.maxParticipants || getTypeSpecificMinimum(draft.hyperlogueType || HyperlogueCategory.CROWDFUND),
            matchesToEvaluate: draft.matchesToEvaluate || 3,
            licenses: [],
            isPaid: false,
            status: HyperlogueStatus.UNPUBLISHED,
            financials: {
              token: tokenForUpdate?.id || defaultToken,
              initiatorContribution:
                draft.initiatorContribution || draft.payoutAmount
                  ? String(draft.payoutAmount)
                  : "0",
              participationContribution:
                draft.participationContributionMinimum || "0",
              agencyFee: draft.agencyFeePercentage || "0",
              payoutToken: tokenForUpdate?.id || defaultToken,
              payoutAmount: draft.payoutAmount
                ? String(draft.payoutAmount)
                : "0",
              payoutTokenDecimals: tokenForUpdate?.decimals,
              // Token Exchange fields
              participationToken: draft.participationToken || "",
              participationTokenDecimals:
                draft.participationTokenDecimals || undefined,
              participationTokenSymbol: draft.participationTokenSymbol || "",
              participationContributionAmount:
                draft.participationContributionAmount || "0",
              initiatorToken: draft.initiatorToken || "",
              initiatorTokenDecimals: draft.initiatorTokenDecimals || undefined,
              initiatorTokenSymbol: draft.initiatorTokenSymbol || "",
            },
            schedule: {
              submissionPeriod: {
                date: new Date(
                  Math.max(new Date().getTime(), minDateTime.getTime()),
                ),
                time: new Date(
                  Math.max(new Date().getTime(), minDateTime.getTime()),
                ),
              },
              evaluationStart: {
                date: new Date(
                  Math.max(
                    new Date().getTime() + DEFAULT_HOUR_OFFSET * 60 * 60 * 1000,
                    minDateTime.getTime(),
                  ),
                ),
                time: new Date(
                  Math.max(
                    new Date().getTime() + DEFAULT_HOUR_OFFSET * 60 * 60 * 1000,
                    minDateTime.getTime(),
                  ),
                ),
              },
              evaluationEnd: {
                date: new Date(
                  Math.max(
                    new Date().getTime() +
                      2 * DEFAULT_HOUR_OFFSET * 60 * 60 * 1000,
                    minDateTime.getTime(),
                  ),
                ),
                time: new Date(
                  Math.max(
                    new Date().getTime() +
                      2 * DEFAULT_HOUR_OFFSET * 60 * 60 * 1000,
                    minDateTime.getTime(),
                  ),
                ),
              },
              insightPublishing: {
                date: new Date(
                  Math.max(
                    new Date().getTime() +
                      3 * DEFAULT_HOUR_OFFSET * 60 * 60 * 1000,
                    minDateTime.getTime(),
                  ),
                ),
                time: new Date(
                  Math.max(
                    new Date().getTime() +
                      3 * DEFAULT_HOUR_OFFSET * 60 * 60 * 1000,
                    minDateTime.getTime(),
                  ),
                ),
              },
            },
          });

          // Run stale data validation after loading draft
          if (runStaleDataValidation) {
            try {
              const result = await runStaleDataValidation();
              if (result.corrections.length > 0) {
                toast({
                  title: "Draft Loaded and Updated",
                  description: `Draft loaded successfully. ${result.corrections.length} outdated values were automatically corrected for current system settings.`,
                  variant: "default",
                });
              } else {
                toast({
                  title: "Draft Copied",
                  description: "The selected draft has been copied to your form.",
                });
              }
            } catch (error) {
              console.error("Validation error:", error);
              toast({
                title: "Draft Copied",
                description: "The selected draft has been copied to your form.",
              });
            }
          } else {
            toast({
              title: "Draft Copied",
              description: "The selected draft has been copied to your form.",
            });
          }
        }}
        trigger={
          <Button
            type="button"
            variant="outline"
            className="flex text-md px-8 border-2 border-black my-2 py-6 mb-4"
          >
            <p className="font-semibold">Copy Previous Inquest</p>
          </Button>
        }
      />
      <Button
        type="button"
        variant="outline"
        onClick={() => {
          // Clear form state
          resetForm();
          // Redirect to hyperlogues page
          router.push("/hyperlogues");
        }}
        className="flex text-md px-8 border-2 border-black my-2 py-6 mb-4"
      >
        <p className="font-semibold">Cancel</p>
      </Button>
    </div>
  );
};
