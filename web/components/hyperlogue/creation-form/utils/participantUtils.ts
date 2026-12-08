/**
 * Participant-related utility functions for Hyperlogue creation form
 *
 * These utilities handle participant count calculations, match limits,
 * and mathematical constraints for hyperlogues.
 */

/**
 * Calculates the maximum allowed pairs based on participant count and UX limits
 * @param participantCount - Number of participants
 * @returns Maximum allowed pairs (matches to evaluate)
 */
export const calculateMaxAllowedPairs = (participantCount: number): number => {
  // Calculate the maximum possible pairs based on participant count
  if (participantCount === 0) {
    return 0;
  }

  // For even number of participants: x/2
  // For odd number of participants: (x-1)/2
  const isEven = participantCount % 2 === 0;
  const mathematicalMaxPairs = isEven
    ? participantCount / 2
    : Math.floor((participantCount - 1) / 2);

  // Overall maximum is the minimum between the UX limit (10) and the mathematical limit
  return Math.min(10, mathematicalMaxPairs);
};

/**
 * Validates if the number of matches to evaluate is valid for the given participant count
 * @param matchesToEvaluate - Number of matches to evaluate
 * @param participantCount - Number of participants
 * @returns Object with validation result and details
 */
export const validateMatchesToEvaluate = (
  matchesToEvaluate: number,
  participantCount: number,
) => {
  const maxAllowed = calculateMaxAllowedPairs(participantCount);
  const isValid = matchesToEvaluate <= maxAllowed;

  return {
    isValid,
    maxAllowed,
    reason: maxAllowed === 10 ? "UX maximum limit" : "Participant count constraint",
    isEven: participantCount % 2 === 0,
    mathematicalMaxPairs: maxAllowed,
  };
};

/**
 * Gets the recommended number of matches to evaluate for a given participant count
 * @param participantCount - Number of participants
 * @returns Recommended number of matches to evaluate
 */
export const getRecommendedMatches = (participantCount: number): number => {
  const maxAllowed = calculateMaxAllowedPairs(participantCount);
  // Recommend 3 matches by default, but cap it at the maximum allowed
  return Math.min(3, maxAllowed);
};

/**
 * Gets the platform minimum for minParticipants for a specific hyperlogue type
 * @param minParticipantsSettings - Object containing platform minimums per type
 * @param hyperlogueType - The type of hyperlogue (crowdfund, token_exchange, free)
 * @returns The minimum allowed minParticipants value for the specified type
 */
export const getMinimumMinParticipantsForType = (
  minParticipantsSettings: { funded: number; unfunded: number; tokenExchange: number },
  hyperlogueType: string,
): number => {
  switch (hyperlogueType) {
    case "crowdfund":
      return minParticipantsSettings.funded;
    case "token_exchange":
      return minParticipantsSettings.tokenExchange;
    case "free":
      return minParticipantsSettings.unfunded;
    default:
      return minParticipantsSettings.funded;
  }
};

/**
 * Gets the minimum max participants for a specific hyperlogue type
 * @param minimumMaxParticipants - Object containing minimum values for each type
 * @param hyperlogueType - The type of hyperlogue (crowdfund, token_exchange, free)
 * @returns The minimum max participants for the specified type
 */
export const getMinimumMaxParticipantsForType = (
  minimumMaxParticipants: { funded: number; unfunded: number; tokenExchange: number },
  hyperlogueType: string,
): number => {
  switch (hyperlogueType) {
    case "crowdfund":
      return minimumMaxParticipants.funded;
    case "token_exchange":
      return minimumMaxParticipants.tokenExchange;
    case "free":
      return minimumMaxParticipants.unfunded;
    default:
      // Default to funded minimum for safety
      return minimumMaxParticipants.funded;
  }
};
