/**
 * Custom hook for validating and correcting stale persisted form data
 *
 * This hook addresses the issue where stored draft hyperlogues may contain
 * outdated data when users return after extended periods. It validates:
 * - Token availability and supported status
 * - Contract minimum requirements (maxParticipants, gas fees, etc.)
 * - Schema validation rules compliance
 * - Date constraints against current minimum requirements
 * - Financial validation against current contract settings
 *
 * The hook automatically corrects invalid values where possible and resets
 * to defaults where correction isn't feasible.
 */

import { useEffect, useCallback, useRef } from "react";
import { UseFormReturn } from "react-hook-form";
import { HyperlogueFormData } from "@/app/lib/types/hyperlogue";
import { HyperlogueCategory } from "@/app/lib/constants";
import { validateStoredTokens, hasStaleTokens } from "@/app/services/hyperlogue/hyperlogueService";
import { SupportedToken } from "@/db/schema";
import { getMinimumMaxParticipantsForType, getMinimumMinParticipantsForType, addHours, getMaxDate } from "../utils";
import { getContractSettings } from "@/app/lib/contract-roles";
import { isAddress } from "viem";
import { add } from "lodash";
import { toast } from "@/app/hooks/use-toast";

interface UseStaleDataValidationParams {
  form: UseFormReturn<HyperlogueFormData>;
  storedFormData: Partial<HyperlogueFormData> | null;
  minimumMaxParticipants: { funded: number; unfunded: number; tokenExchange: number };
  minParticipantsSettings: { funded: number; unfunded: number; tokenExchange: number };
  supportedTokens: SupportedToken[];
  minDateTime: Date;
  isLoadingContractData: boolean;
  onValidationComplete?: () => void;
  autoValidate?: boolean;
}

interface ValidationResult {
  isValid: boolean;
  corrections: string[];
  errors: string[];
}

interface SchemaValidationResult {
  valid: boolean;
  corrections: string[];
}

export const useStaleDataValidation = ({
  form,
  storedFormData,
  minimumMaxParticipants,
  minParticipantsSettings,
  supportedTokens,
  minDateTime,
  isLoadingContractData,
  onValidationComplete,
  autoValidate = false,
}: UseStaleDataValidationParams) => {
  const validationRunRef = useRef(false);
  const correctionsMadeRef = useRef<string[]>([]);

  const validateTokens = useCallback(async (): Promise<{ valid: boolean; corrections: string[] }> => {
    if (!storedFormData?.financials) return { valid: true, corrections: [] };

    const corrections: string[] = [];
    let hasInvalidTokens = false;

    try {
      const currentTokens = await validateStoredTokens();
      const supportedTokenIds = new Set(supportedTokens.map(t => t.id));
      const supportedTokenSymbols = new Set(supportedTokens.map(t => t.symbol));

      // Validate and correct token fields
      const financials = storedFormData.financials;
      const defaultToken = supportedTokens[0]?.id || "";

      // Check main token
      if (financials.token && !supportedTokenIds.has(financials.token) && !supportedTokenSymbols.has(financials.token)) {
        form.setValue("financials.token", defaultToken);
        corrections.push(`Updated main token from "${financials.token}" to "${defaultToken}" (token no longer supported)`);
        hasInvalidTokens = true;
      }

      // Check payout token
      if (financials.payoutToken && !supportedTokenIds.has(financials.payoutToken) && !supportedTokenSymbols.has(financials.payoutToken)) {
        form.setValue("financials.payoutToken", defaultToken);
        corrections.push(`Updated payout token from "${financials.payoutToken}" to "${defaultToken}" (token no longer supported)`);
        hasInvalidTokens = true;
      }

      // For token exchange types, validate custom token addresses
      if (storedFormData.hyperlogueType === HyperlogueCategory.TOKEN_EXCHANGE) {
        if (financials.participationToken && !isAddress(financials.participationToken)) {
          form.setValue("financials.participationToken", "");
          corrections.push("Cleared invalid participation token address");
          hasInvalidTokens = true;
        }

        if (financials.initiatorToken && !isAddress(financials.initiatorToken)) {
          form.setValue("financials.initiatorToken", "");
          corrections.push("Cleared invalid initiator token address");
          hasInvalidTokens = true;
        }
      }

      return { valid: !hasInvalidTokens, corrections };
    } catch (error) {
      console.error("Token validation failed:", error);
      return { valid: false, corrections: ["Failed to validate tokens - using defaults"] };
    }
  }, [storedFormData, supportedTokens, form]);

  const validateMaxParticipants = useCallback((): { valid: boolean; corrections: string[] } => {
    if (!storedFormData?.maxParticipants || !storedFormData?.hyperlogueType) {
      return { valid: true, corrections: [] };
    }

    const corrections: string[] = [];
    const currentMax = storedFormData.maxParticipants;
    const hyperlogueType = storedFormData.hyperlogueType;
    const contractMinimum = getMinimumMaxParticipantsForType(minimumMaxParticipants, hyperlogueType);

    // Validate against contract minimum
    if (currentMax < contractMinimum) {
      form.setValue("maxParticipants", contractMinimum);
      corrections.push(`Updated max participants from ${currentMax} to ${contractMinimum} (contract minimum increased)`);
      return { valid: false, corrections };
    }

    // Validate against schema maximum (1000)
    if (currentMax > 1000) {
      form.setValue("maxParticipants", 1000);
      corrections.push(`Updated max participants from ${currentMax} to 1000 (exceeds schema maximum)`);
      return { valid: false, corrections };
    }

    // Validate against minParticipants
    const minParticipants = storedFormData.minParticipants || 7;
    if (currentMax <= minParticipants) {
      const newMax = Math.max(contractMinimum, minParticipants + 1);
      form.setValue("maxParticipants", newMax);
      corrections.push(`Updated max participants from ${currentMax} to ${newMax} (must be greater than min participants)`);
      return { valid: false, corrections };
    }

    return { valid: true, corrections };
  }, [storedFormData, minimumMaxParticipants, form]);

  const validateDates = useCallback((): { valid: boolean; corrections: string[] } => {
    if (!storedFormData?.schedule) return { valid: true, corrections: [] };

    const corrections: string[] = [];
    const schedule = storedFormData.schedule;
    let hasDateIssues = false;

    // Check if any stored dates are before the current minimum allowed date
    const scheduleFields = [
      { key: 'submissionPeriod', label: 'submission deadline' },
      { key: 'evaluationStart', label: 'evaluation start' },
      { key: 'evaluationEnd', label: 'evaluation end' },
      { key: 'insightPublishing', label: 'insight publishing' },
      { key: 'tokenRedemption', label: 'token redemption' },
    ];

    scheduleFields.forEach(({ key, label }) => {
      const dateField = schedule[key as keyof typeof schedule] as any;
      if (dateField?.date) {
        const storedDate = new Date(dateField.date);
        if (storedDate < minDateTime) {
          // Calculate new date with appropriate offset
          const fieldIndex = scheduleFields.findIndex(field => field.key === key);
          const hourOffset = (fieldIndex >= 0 ? fieldIndex : 0) + 1;
          const newDate = getMaxDate(addHours(new Date(), hourOffset * 24), minDateTime);

          // Type-safe field updates
          if (key === 'submissionPeriod') {
            form.setValue("schedule.submissionPeriod.date", newDate);
            form.setValue("schedule.submissionPeriod.time", newDate);
          } else if (key === 'evaluationStart') {
            form.setValue("schedule.evaluationStart.date", newDate);
            form.setValue("schedule.evaluationStart.time", newDate);
          } else if (key === 'evaluationEnd') {
            form.setValue("schedule.evaluationEnd.date", newDate);
            form.setValue("schedule.evaluationEnd.time", newDate);
          } else if (key === 'insightPublishing') {
            form.setValue("schedule.insightPublishing.date", newDate);
            form.setValue("schedule.insightPublishing.time", newDate);
          } else if (key === 'tokenRedemption') {
            form.setValue("schedule.tokenRedemption.date", newDate);
            form.setValue("schedule.tokenRedemption.time", newDate);
          }

          const correctionMessage = `Updated ${label} from ${storedDate.toLocaleDateString()} to ${newDate.toLocaleDateString()} (date was in the past)`;
          corrections.push(correctionMessage);

          // Show user notification for date adjustments
          toast({
            title: "Schedule Updated",
            description: correctionMessage,
            variant: "default",
          });

          hasDateIssues = true;
        }
      }
    });

    return { valid: !hasDateIssues, corrections };
  }, [storedFormData, minDateTime, form]);

  const validateGasFees = useCallback(async (): Promise<{ valid: boolean; corrections: string[] }> => {
    if (!storedFormData?.hyperlogueType) return { valid: true, corrections: [] };

    const corrections: string[] = [];

    try {
      // Get current contract gas fee settings to ensure they're available
      const contractSettings = await getContractSettings();

      // Verify gas fees are available for the stored hyperlogue type
      const hyperlogueType = storedFormData.hyperlogueType;

      let gasFeesAvailable = false;

      if (hyperlogueType === HyperlogueCategory.CROWDFUND) {
        gasFeesAvailable = !!(contractSettings.initiatorPlatformFee?.funded && contractSettings.participantPlatformFee?.funded);
      } else if (hyperlogueType === HyperlogueCategory.TOKEN_EXCHANGE) {
        gasFeesAvailable = !!(contractSettings.initiatorPlatformFee?.tokenExchange && contractSettings.participantPlatformFee?.tokenExchange);
      } else if (hyperlogueType === HyperlogueCategory.FREE) {
        gasFeesAvailable = !!(contractSettings.initiatorPlatformFee?.unfunded);
      }

      if (!gasFeesAvailable) {
        corrections.push("Gas fee information is not available for the selected hyperlogue type");
        return { valid: false, corrections };
      }

      return { valid: true, corrections };
    } catch (error) {
      console.error("Gas fee validation failed:", error);
      corrections.push("Failed to validate current gas fees - please check network conditions");
      return { valid: false, corrections };
    }
  }, [storedFormData]);

  const validateSchemaCompliance = useCallback((): SchemaValidationResult => {
    if (!storedFormData || !minimumMaxParticipants) return { valid: true, corrections: [] };

    const corrections: string[] = [];
    let hasSchemaIssues = false;

    // Get the type-specific platform minimum for minParticipants
    const hyperlogueType = storedFormData.hyperlogueType || HyperlogueCategory.CROWDFUND;
    const typeMinimum = getMinimumMinParticipantsForType(minParticipantsSettings, hyperlogueType);

    // Validate minParticipants against platform settings
    const storedMinParticipants = storedFormData.minParticipants;
    if (storedMinParticipants && storedMinParticipants < typeMinimum) {
      form.setValue("minParticipants", typeMinimum);
      corrections.push(`Updated minimum participants from ${storedMinParticipants} to ${typeMinimum} (platform minimum increased)`);
      hasSchemaIssues = true;

      toast({
        title: "Minimum Participants Updated",
        description: `Platform minimum participants requirement for this hyperlogue type increased from ${storedMinParticipants} to ${typeMinimum}`,
        variant: "default",
      });
    }

    // Validate maxParticipants against schema constraints
    const storedMaxParticipants = storedFormData.maxParticipants;
    if (storedMaxParticipants) {
      // Check against schema maximum (1000)
      if (storedMaxParticipants > 1000) {
        form.setValue("maxParticipants", 1000);
        corrections.push(`Updated maximum participants from ${storedMaxParticipants} to 1000 (schema maximum)`);
        hasSchemaIssues = true;
      }

      // Check against current minimum for hyperlogue type
      if (storedFormData.hyperlogueType) {
        const typeSpecificMinimum = getMinimumMaxParticipantsForType(minimumMaxParticipants, storedFormData.hyperlogueType);
        if (storedMaxParticipants < typeSpecificMinimum) {
          form.setValue("maxParticipants", typeSpecificMinimum);
          corrections.push(`Updated maximum participants from ${storedMaxParticipants} to ${typeSpecificMinimum} (type-specific minimum)`);
          hasSchemaIssues = true;
        }
      }
    }

    return { valid: !hasSchemaIssues, corrections };
  }, [storedFormData, minimumMaxParticipants, minParticipantsSettings, form]);

  const validateFinancials = useCallback((): { valid: boolean; corrections: string[] } => {
    if (!storedFormData?.financials || !storedFormData?.hyperlogueType) {
      return { valid: true, corrections: [] };
    }

    const corrections: string[] = [];
    const financials = storedFormData.financials;
    const hyperlogueType = storedFormData.hyperlogueType;
    let hasFinancialIssues = false;

    // Validate required financial fields based on hyperlogue type
    if (hyperlogueType === HyperlogueCategory.CROWDFUND || hyperlogueType === HyperlogueCategory.TOKEN_EXCHANGE) {
      // Validate initiator contribution
      const initContrib = parseFloat(financials.initiatorContribution || "0");
      if (isNaN(initContrib) || initContrib <= 0) {
        form.setValue("financials.initiatorContribution", "1");
        corrections.push("Reset initiator contribution to minimum value (was invalid or zero)");
        hasFinancialIssues = true;
      }

      // Validate participation contribution for crowdfund
      if (hyperlogueType === HyperlogueCategory.CROWDFUND) {
        const partContrib = parseFloat(financials.participationContribution || "0");
        if (isNaN(partContrib) || partContrib <= 0) {
          form.setValue("financials.participationContribution", "1");
          corrections.push("Reset participation contribution to minimum value (was invalid or zero)");
          hasFinancialIssues = true;
        }
      }

      // Validate token exchange specific fields
      if (hyperlogueType === HyperlogueCategory.TOKEN_EXCHANGE) {
        const partContribAmount = parseFloat(financials.participationContributionAmount || "0");
        if (isNaN(partContribAmount) || partContribAmount <= 0) {
          form.setValue("financials.participationContributionAmount", "1");
          corrections.push("Reset participation contribution amount to minimum value (was invalid or zero)");
          hasFinancialIssues = true;
        }
      }
    }

    // Validate agency fee (should be numeric and non-negative)
    const agencyFee = parseFloat(financials.agencyFee || "0");
    if (isNaN(agencyFee) || agencyFee < 0) {
      form.setValue("financials.agencyFee", "0");
      corrections.push("Reset initiator commission to 0 (was invalid)");
      hasFinancialIssues = true;
    }

    return { valid: !hasFinancialIssues, corrections };
  }, [storedFormData, form]);

  const validateMatchesToEvaluate = useCallback((): { valid: boolean; corrections: string[] } => {
    if (!storedFormData?.matchesToEvaluate || !storedFormData?.minParticipants) {
      return { valid: true, corrections: [] };
    }

    const corrections: string[] = [];
    const currentMatches = storedFormData.matchesToEvaluate;
    const minParticipants = storedFormData.minParticipants;

    // Calculate maximum allowed matches based on minimum participants
    const maxAllowedPairs = Math.floor(minParticipants / 2);
    const maxAllowedMatches = Math.min(maxAllowedPairs, 10); // Schema maximum is 10

    if (currentMatches > maxAllowedMatches) {
      form.setValue("matchesToEvaluate", maxAllowedMatches);
      corrections.push(`Updated matches to evaluate from ${currentMatches} to ${maxAllowedMatches} (exceeded maximum for ${minParticipants} participants)`);
      return { valid: false, corrections };
    }

    // Validate against schema minimum (3)
    if (currentMatches < 3) {
      form.setValue("matchesToEvaluate", 3);
      corrections.push(`Updated matches to evaluate from ${currentMatches} to 3 (schema minimum)`);
      return { valid: false, corrections };
    }

    return { valid: true, corrections };
  }, [storedFormData, form]);

  const runFullValidation = useCallback(async (): Promise<ValidationResult> => {
    if (!storedFormData || isLoadingContractData || validationRunRef.current) {
      return { isValid: true, corrections: [], errors: [] };
    }

    validationRunRef.current = true;
    const allCorrections: string[] = [];
    const errors: string[] = [];

    try {
      // Run all validation checks
      const [
        tokenValidation,
        maxParticipantsValidation,
        datesValidation,
        financialsValidation,
        matchesValidation,
        gasFeeValidation,
        schemaValidation,
      ] = await Promise.all([
        validateTokens(),
        Promise.resolve(validateMaxParticipants()),
        Promise.resolve(validateDates()),
        Promise.resolve(validateFinancials()),
        Promise.resolve(validateMatchesToEvaluate()),
        validateGasFees(),
        Promise.resolve(validateSchemaCompliance()),
      ]);

      // Collect all corrections
      allCorrections.push(...tokenValidation.corrections);
      allCorrections.push(...maxParticipantsValidation.corrections);
      allCorrections.push(...datesValidation.corrections);
      allCorrections.push(...financialsValidation.corrections);
      allCorrections.push(...matchesValidation.corrections);
      allCorrections.push(...gasFeeValidation.corrections);
      allCorrections.push(...schemaValidation.corrections);

      const isValid = tokenValidation.valid &&
                     maxParticipantsValidation.valid &&
                     datesValidation.valid &&
                     financialsValidation.valid &&
                     matchesValidation.valid &&
                     gasFeeValidation.valid &&
                     schemaValidation.valid;

      correctionsMadeRef.current = allCorrections;

      // Show summary notification if corrections were made
      if (allCorrections.length > 0) {
        toast({
          title: "Draft Updated",
          description: `${allCorrections.length} stale data ${allCorrections.length === 1 ? 'item was' : 'items were'} automatically corrected.`,
          variant: "default",
        });
      }

      return { isValid, corrections: allCorrections, errors };
    } catch (error) {
      const errorMessage = `Validation failed: ${error instanceof Error ? error.message : 'Unknown error'}`;
      errors.push(errorMessage);
      console.error("Stale data validation error:", error);
      return { isValid: false, corrections: allCorrections, errors };
    } finally {
      validationRunRef.current = false;
    }
  }, [
    storedFormData,
    isLoadingContractData,
    validateTokens,
    validateMaxParticipants,
    validateDates,
    validateFinancials,
    validateMatchesToEvaluate,
    validateGasFees,
    validateSchemaCompliance,
  ]);

  return {
    runValidation: runFullValidation,
    getCorrections: () => correctionsMadeRef.current,
  };
};
