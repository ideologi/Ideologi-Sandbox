/**
 * Custom hook for form validation and dynamic schema management
 *
 * This hook handles:
 * - Dynamic schema creation based on contract minimums
 * - Form validation state
 * - Default values calculation
 */

import { useMemo } from "react";
import { useForm, UseFormReturn } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  HyperlogueCategory,
  DEFAULT_HOUR_OFFSET,
  HyperlogueStatus,
} from "@/app/lib/constants";
import { SupportedToken } from "@/db/schema";
import {
  createHyperlogueFormSchema,
  HyperlogueFormData,
} from "@/app/lib/types/hyperlogue";
import { addHours, getMaxDate, getMinimumMaxParticipantsForType, getMinimumMinParticipantsForType } from "../utils";

interface UseHyperlogueValidationParams {
  minimumMaxParticipants: { funded: number; unfunded: number; tokenExchange: number };
  minParticipantsSettings: { funded: number; unfunded: number; tokenExchange: number };
  storedFormData: Partial<HyperlogueFormData> | null;
  supportedTokens: SupportedToken[];
  minDateTime: Date;
}

interface UseHyperlogueValidationReturn {
  form: UseFormReturn<HyperlogueFormData>;
  dynamicSchema: ReturnType<typeof createHyperlogueFormSchema>;
  defaultToken: string;
}

export const useHyperlogueValidation = ({
  minimumMaxParticipants,
  minParticipantsSettings,
  storedFormData,
  supportedTokens,
  minDateTime,
}: UseHyperlogueValidationParams): UseHyperlogueValidationReturn => {
  // Initialize form with first token as default if no stored token
  const defaultToken = supportedTokens[0]?.id || "";

  // Create schema with minimums based on contract and platform settings
  const dynamicSchema = useMemo(
    () => {
      // Use a safe default minimum if contract data isn't loaded yet
      const minimumForSchema = minimumMaxParticipants.funded > 0 ?
        Math.min(
          minimumMaxParticipants.funded,
          minimumMaxParticipants.unfunded,
          minimumMaxParticipants.tokenExchange
        ) : 7;
      // Floor for minParticipants: smallest platform minimum across all types
      const minimumMinParticipants = Math.min(
        minParticipantsSettings.funded,
        minParticipantsSettings.unfunded,
        minParticipantsSettings.tokenExchange,
      );
      return createHyperlogueFormSchema(minimumForSchema, minimumMinParticipants);
    },
    [minimumMaxParticipants, minParticipantsSettings],
  );

  const form = useForm<HyperlogueFormData>({
    resolver: zodResolver(dynamicSchema),
    defaultValues: {
      inquest: storedFormData?.inquest || "",
      description: storedFormData?.description || "",
      hyperlogueType:
        storedFormData?.hyperlogueType || HyperlogueCategory.CROWDFUND,
      minParticipants: storedFormData?.minParticipants ||
        getMinimumMinParticipantsForType(
          minParticipantsSettings,
          storedFormData?.hyperlogueType || HyperlogueCategory.CROWDFUND,
        ),
      maxParticipants:
        storedFormData?.maxParticipants || getMinimumMaxParticipantsForType(minimumMaxParticipants, storedFormData?.hyperlogueType || HyperlogueCategory.CROWDFUND),
      matchesToEvaluate: storedFormData?.matchesToEvaluate || 3,
      licenses: storedFormData?.licenses || [],
      financials: {
        token: storedFormData?.financials?.token || defaultToken,
        initiatorContribution:
          storedFormData?.financials?.initiatorContribution || "",
        participationContribution:
          storedFormData?.financials?.participationContribution || "",
        agencyFee: storedFormData?.financials?.agencyFee || "0",
        payoutToken: storedFormData?.financials?.payoutToken || defaultToken,
        // Token Exchange fields
        participationToken:
          storedFormData?.financials?.participationToken || "",
        participationTokenDecimals:
          storedFormData?.financials?.participationTokenDecimals || undefined,
        participationTokenSymbol:
          storedFormData?.financials?.participationTokenSymbol || "",
        participationContributionAmount:
          storedFormData?.financials?.participationContributionAmount || "0",
        initiatorToken: storedFormData?.financials?.initiatorToken || "",
        initiatorTokenDecimals:
          storedFormData?.financials?.initiatorTokenDecimals || undefined,
        initiatorTokenSymbol:
          storedFormData?.financials?.initiatorTokenSymbol || "",
      },
      schedule: (() => {
        const baseDate = getMaxDate(new Date(), minDateTime);
        const submissionDate =
          storedFormData?.schedule?.submissionPeriod?.date || baseDate;
        const evaluationStartDate =
          storedFormData?.schedule?.evaluationStart?.date ||
          getMaxDate(addHours(new Date(), DEFAULT_HOUR_OFFSET), minDateTime);
        const evaluationEndDate =
          storedFormData?.schedule?.evaluationEnd?.date ||
          getMaxDate(
            addHours(new Date(), 2 * DEFAULT_HOUR_OFFSET),
            minDateTime,
          );
        const insightDate =
          storedFormData?.schedule?.insightPublishing?.date ||
          getMaxDate(
            addHours(new Date(), 3 * DEFAULT_HOUR_OFFSET),
            minDateTime,
          );
        const redemptionDate =
          storedFormData?.schedule?.tokenRedemption?.date ||
          getMaxDate(
            addHours(new Date(), 4 * DEFAULT_HOUR_OFFSET),
            minDateTime,
          );

        return {
          submissionPeriod: {
            date: submissionDate,
            time:
              storedFormData?.schedule?.submissionPeriod?.time ||
              submissionDate,
          },
          evaluationStart: {
            date: evaluationStartDate,
            time:
              storedFormData?.schedule?.evaluationStart?.time ||
              evaluationStartDate,
          },
          evaluationEnd: {
            date: evaluationEndDate,
            time:
              storedFormData?.schedule?.evaluationEnd?.time ||
              evaluationEndDate,
          },
          insightPublishing: {
            date: insightDate,
            time:
              storedFormData?.schedule?.insightPublishing?.time || insightDate,
          },
          tokenRedemption: storedFormData?.schedule?.tokenRedemption
            ? {
                date: storedFormData.schedule.tokenRedemption.date,
                time: storedFormData.schedule.tokenRedemption.time,
              }
            : undefined,
        };
      })(),
      status: HyperlogueStatus.UNPUBLISHED,
    },
  });

  return {
    form,
    dynamicSchema,
    defaultToken,
  };
};
