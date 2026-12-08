/**
 * Custom hook for participant-related validation and automatic adjustments
 *
 * This hook handles:
 * - Matches to evaluate validation and auto-adjustment
 * - Max participants updates for FREE hyperlogues
 * - Form validation triggers
 */

import { useEffect, useRef, useCallback } from "react";
import { UseFormReturn } from "react-hook-form";
import { HyperlogueCategory } from "@/app/lib/constants";
import { validateMatchesToEvaluate, participantLogger, getMinimumMaxParticipantsForType, getMinimumMinParticipantsForType } from "../utils";
import { useValidationBatcher } from "../utils/formSyncUtils";
import { HyperlogueFormData } from "@/app/lib/types/hyperlogue";

interface UseParticipantValidationParams {
  form: UseFormReturn<HyperlogueFormData>;
  minParticipants: number;
  matchesToEvaluate: number;
  hyperlogueType: HyperlogueCategory;
  minimumMaxParticipants: { funded: number; unfunded: number; tokenExchange: number };
  minParticipantsSettings: { funded: number; unfunded: number; tokenExchange: number };
}

export const useParticipantValidation = ({
  form,
  minParticipants,
  matchesToEvaluate,
  hyperlogueType,
  minimumMaxParticipants,
  minParticipantsSettings,
}: UseParticipantValidationParams) => {
  // Batched validation to prevent cascading updates
  const { triggerFieldValidation } = useValidationBatcher(form);
  
  // Track previous values to prevent unnecessary updates
  const prevMinParticipants = useRef(minParticipants);
  const prevMatchesToEvaluate = useRef(matchesToEvaluate);
  const isAdjusting = useRef(false);

  // Stable adjustment function
  const adjustMatchesToEvaluate = useCallback((newMinParticipants: number) => {
    if (isAdjusting.current) return;
    
    const currentMatchesToEvaluate = form.getValues().matchesToEvaluate;
    const validation = validateMatchesToEvaluate(
      currentMatchesToEvaluate,
      newMinParticipants,
    );

    // If current value exceeds the maximum allowed, adjust it
    if (!validation.isValid) {
      isAdjusting.current = true;
      
      form.setValue("matchesToEvaluate", validation.maxAllowed, {
        shouldDirty: true,
        shouldTouch: true,
        shouldValidate: false, // Prevent immediate validation cascade
      });

      participantLogger.info(
        "Adjusted matchesToEvaluate based on constraints",
        {
          previousValue: currentMatchesToEvaluate,
          newValue: validation.maxAllowed,
          reason: validation.reason,
          minParticipants: newMinParticipants,
          isEven: validation.isEven,
          mathematicalMaxPairs: validation.mathematicalMaxPairs,
        },
      );
      
      // Batch validation for later
      const timeoutId = setTimeout(() => {
        triggerFieldValidation("matchesToEvaluate");
        isAdjusting.current = false;
      }, 50);
      
      // Return cleanup function
      return () => clearTimeout(timeoutId);
    }
  }, [form, triggerFieldValidation]);

  // Only trigger when minParticipants actually changes
  useEffect(() => {
    if (prevMinParticipants.current !== minParticipants) {
      prevMinParticipants.current = minParticipants;
      adjustMatchesToEvaluate(minParticipants);
    }
  }, [minParticipants, adjustMatchesToEvaluate]);

  // On mount: correct minParticipants if it's below the platform minimum for the current type
  // (handles case where a stale draft was stored before platform minimums were raised)
  const hasMountChecked = useRef(false);
  useEffect(() => {
    if (hasMountChecked.current) return;
    hasMountChecked.current = true;
    const typeMinimum = getMinimumMinParticipantsForType(minParticipantsSettings, hyperlogueType);
    const currentMinParticipants = form.getValues().minParticipants;
    if (currentMinParticipants < typeMinimum) {
      form.setValue("minParticipants", typeMinimum, {
        shouldDirty: true,
        shouldTouch: true,
        shouldValidate: false,
      });
      participantLogger.info("Mount: corrected minParticipants below platform minimum", {
        previousValue: currentMinParticipants,
        newValue: typeMinimum,
        hyperlogueType,
      });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Track previous values to prevent unnecessary updates
  const prevHyperlogueType = useRef(hyperlogueType);
  const prevMinimumMaxParticipants = useRef(minimumMaxParticipants);

  // Revalidate max participants when hyperlogue type changes,
  // and auto-correct minParticipants if it falls below the type-specific platform minimum
  useEffect(() => {
    if (prevHyperlogueType.current !== hyperlogueType) {
      prevHyperlogueType.current = hyperlogueType;

      const typeMinimum = getMinimumMinParticipantsForType(minParticipantsSettings, hyperlogueType);
      const currentMinParticipants = form.getValues().minParticipants;

      if (currentMinParticipants < typeMinimum) {
        form.setValue("minParticipants", typeMinimum, {
          shouldDirty: true,
          shouldTouch: true,
          shouldValidate: false,
        });
        participantLogger.info("Auto-corrected minParticipants for new type", {
          previousValue: currentMinParticipants,
          newValue: typeMinimum,
          hyperlogueType,
        });
      }

      const timeoutId = setTimeout(() => {
        triggerFieldValidation("maxParticipants");
        triggerFieldValidation("minParticipants");
      }, 50);

      return () => clearTimeout(timeoutId);
    }
  }, [hyperlogueType, minParticipantsSettings, form, triggerFieldValidation]);

  // Update max participants for FREE hyperlogues (with loop prevention)
  useEffect(() => {
    const typeSpecificMinimum = getMinimumMaxParticipantsForType(minimumMaxParticipants, hyperlogueType);
    
    if (
      hyperlogueType === HyperlogueCategory.FREE &&
      typeSpecificMinimum > 1 &&
      (prevHyperlogueType.current !== hyperlogueType || 
       prevMinimumMaxParticipants.current !== minimumMaxParticipants)
    ) {
      const currentMaxParticipants = form.getValues().maxParticipants;

      // Always update for FREE hyperlogues to ensure it's set correctly
      if (currentMaxParticipants !== typeSpecificMinimum) {
        form.setValue("maxParticipants", typeSpecificMinimum, {
          shouldDirty: true,
          shouldTouch: true,
          shouldValidate: false, // Prevent immediate validation cascade
        });

        participantLogger.info("Updated max participants for FREE hyperlogue", {
          previousValue: currentMaxParticipants,
          newValue: typeSpecificMinimum,
          hyperlogueType,
        });

        // Batch validation for later
        const timeoutId = setTimeout(() => {
          triggerFieldValidation("maxParticipants");
        }, 50);
        
        // Store for cleanup (will be cleaned by the effect cleanup)
        return () => clearTimeout(timeoutId);
      }
      
      // Update previous values
      prevHyperlogueType.current = hyperlogueType;
      prevMinimumMaxParticipants.current = minimumMaxParticipants;
    }
  }, [hyperlogueType, minimumMaxParticipants, form, triggerFieldValidation]);

  // Trigger validation for maxParticipants when contract minimum changes (debounced)
  useEffect(() => {
    const typeSpecificMinimum = getMinimumMaxParticipantsForType(minimumMaxParticipants, hyperlogueType);
    if (typeSpecificMinimum > 0 && prevMinimumMaxParticipants.current !== minimumMaxParticipants) {
      // Debounce validation trigger to prevent excessive calls
      const timeoutId = setTimeout(() => {
        triggerFieldValidation("maxParticipants");
      }, 100);
      
      return () => clearTimeout(timeoutId);
    }
  }, [minimumMaxParticipants, hyperlogueType, triggerFieldValidation]);
};
