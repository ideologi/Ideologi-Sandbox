/**
 * Custom hook for synchronizing React Hook Form with Zustand store
 *
 * This hook handles:
 * - Two-way synchronization between form and store (with loop prevention)
 * - Form status updates (dirty, valid)
 * - Token validation on mount
 * - Debounced updates to prevent performance issues
 */

import { useEffect, useCallback, useState, useRef } from "react";
import { UseFormReturn } from "react-hook-form";
import { useHyperlogueForm } from "@/app/lib/store/hyperlogueForm";
import { HyperlogueFormData } from "@/app/lib/types/hyperlogue";
import { HyperlogueCategory } from "@/app/lib/constants";
import { SupportedToken } from "@/db/schema";
import {
  areFormValuesEqual,
  useSyncDirection,
  useDebouncedCallback,
} from "../utils/formSyncUtils";
import { getMinimumMinParticipantsForType } from "../utils";
import { useStaleDataValidation } from "./useStaleDataValidation";
import {
  publishHyperlogue as publishHyperlogueService,
  validateStoredTokens as validateStoredTokensService,
  hasStaleTokens,
  type PublishHyperlogueRequest,
  type PublishedTransactionAmounts,
} from "@/app/services/hyperlogue/hyperlogueService";

interface UseFormSynchronizationParams {
  form: UseFormReturn<HyperlogueFormData>;
  minimumMaxParticipants: { funded: number; unfunded: number; tokenExchange: number };
  minParticipantsSettings: { funded: number; unfunded: number; tokenExchange: number };
  supportedTokens: SupportedToken[];
  minDateTime: Date;
  isLoadingContractData: boolean;
}

interface UseFormSynchronizationReturn {
  storedFormData: Partial<HyperlogueFormData> | null;
  updateFormData: (data: Partial<HyperlogueFormData>) => void;
  setFormStatus: (isDirty: boolean, isValid: boolean) => void;
  resetForm: () => void;
  publishHyperlogue: (
    customId?: string,
    txHash?: string,
    transactionAmounts?: PublishedTransactionAmounts,
  ) => Promise<string>;
  validationComplete: boolean;
  staleDataCorrections: string[];
  runStaleDataValidation: () => Promise<{
    isValid: boolean;
    corrections: string[];
    errors: string[];
  }>;
}

export const useFormSynchronization = ({
  form,
  minimumMaxParticipants,
  minParticipantsSettings,
  supportedTokens,
  minDateTime,
  isLoadingContractData,
}: UseFormSynchronizationParams): UseFormSynchronizationReturn => {
  const {
    formData: storedFormData,
    hyperlogueId: storedHyperlogueId,
    updateFormData,
    setFormStatus,
    resetForm,
  } = useHyperlogueForm();

  // Sync direction tracking to prevent infinite loops
  const { setSyncDirection, isSyncing, resetSync } = useSyncDirection();

  // State to track validation completion and corrections
  const [validationComplete, setValidationComplete] = useState(false);
  const [staleDataCorrections, setStaleDataCorrections] = useState<string[]>([]);
  
  // Ref to track if token validation has already run
  const hasValidatedTokens = useRef(false);

  // Comprehensive stale data validation hook (manual trigger only)
  const { runValidation, getCorrections } = useStaleDataValidation({
    form,
    storedFormData,
    minimumMaxParticipants,
    minParticipantsSettings,
    supportedTokens,
    minDateTime,
    isLoadingContractData,
    onValidationComplete: () => {
      setValidationComplete(true);
      setStaleDataCorrections(getCorrections());
    },
    autoValidate: false, // Only validate when explicitly requested
  });

  // Validate stored tokens on component mount to ensure they're still supported
  useEffect(() => {
    const validateTokens = async () => {
      // Prevent running multiple times
      if (hasValidatedTokens.current) return;
      
      try {
        if (!storedFormData?.financials) return;

        hasValidatedTokens.current = true;
        const currentTokens = await validateStoredTokensService();
        const hasStaleTokensFlag = hasStaleTokens(storedFormData, currentTokens);

        // If tokens are stale, reset to default form data
        if (hasStaleTokensFlag) {
          console.warn('Stored hyperlogue form contains outdated token references. Resetting to default state.');
          resetForm();
        }
      } catch (error) {
        console.warn('Failed to validate stored tokens:', error);
        // Don't reset on validation failure (network issues, etc.)
        hasValidatedTokens.current = false; // Allow retry on error
      }
    };

    validateTokens();
  }, [storedFormData, resetForm]); // Include dependencies but use ref to prevent multiple runs

  // Local publish hyperlogue function
  const publishHyperlogue = async (
    customId?: string,
    txHash?: string,
    transactionAmounts?: PublishedTransactionAmounts
  ): Promise<string> => {
    try {
      const idToUse = customId || storedHyperlogueId;

      const request: PublishHyperlogueRequest = {
        formData: storedFormData,
        hyperlogueId: idToUse,
        txHash,
        transactionAmounts,
      };

      const response = await publishHyperlogueService(request);

      if (response.success && response.data) {
        return response.data.id;
      } else {
        throw new Error(response.message || "Failed to publish hyperlogue");
      }
    } catch (error) {
      console.error("Failed to publish hyperlogue:", error);
      throw error;
    }
  };

  // Debounced store update to prevent excessive calls
  const debouncedUpdateFormData = useDebouncedCallback(
    (value: Partial<HyperlogueFormData>) => {
      if (!isSyncing("store-to-form")) {
        setSyncDirection("form-to-store");
        updateFormData(value);
        setFormStatus(form.formState.isDirty, form.formState.isValid);
        resetSync();
      }
    },
    150, // 150ms debounce
    [updateFormData, setFormStatus, isSyncing, setSyncDirection, resetSync],
  );

  // Safe form-to-store sync
  const handleFormChange = useCallback(
    (value: any) => {
      if (!isSyncing("store-to-form")) {
        const currentFormValues = form.getValues();
        if (!areFormValuesEqual(value, storedFormData)) {
          debouncedUpdateFormData(value as Partial<HyperlogueFormData>);
        }
      }
    },
    [form, storedFormData, debouncedUpdateFormData, isSyncing],
  );

  // Watch and sync form state to global state
  useEffect(() => {
    const subscription = form.watch(handleFormChange);
    return () => subscription.unsubscribe();
  }, [form, handleFormChange]);

  // Stored drafts can predate a change to the configured minimums.
  const applyPlatformMinimums = useCallback(
    (data: Partial<HyperlogueFormData>): Partial<HyperlogueFormData> => {
      const typeMinimum = getMinimumMinParticipantsForType(
        minParticipantsSettings,
        data.hyperlogueType || HyperlogueCategory.CROWDFUND,
      );

      if (data.minParticipants != null && data.minParticipants >= typeMinimum) {
        return data;
      }

      return { ...data, minParticipants: typeMinimum };
    },
    [minParticipantsSettings],
  );

  // Sync stored data back to form when store updates
  useEffect(() => {
    if (storedFormData && !isSyncing("form-to-store")) {
      const currentFormValues = form.getValues();

      if (!areFormValuesEqual(storedFormData, currentFormValues)) {
        setSyncDirection("store-to-form");
        form.reset(applyPlatformMinimums(storedFormData));
        resetSync();
      }
    }
  }, [
    storedFormData,
    form,
    isSyncing,
    setSyncDirection,
    resetSync,
    applyPlatformMinimums,
  ]);

  return {
    storedFormData,
    updateFormData,
    setFormStatus,
    resetForm,
    publishHyperlogue,
    validationComplete,
    staleDataCorrections,
    runStaleDataValidation: runValidation, // Expose for manual triggering
  };
};
