/**
 * Utility functions for Hyperlogue creation form
 *
 * This index file exports all utility functions for easy importing
 * throughout the hyperlogue creation form components.
 */

// Schedule utilities
export {
  combineDateTime,
  combineToTimestamp,
  enforceScheduleCascading,
  updateScheduleWithCascading,
} from "./scheduleUtils";

// Participant utilities
export {
  calculateMaxAllowedPairs,
  validateMatchesToEvaluate,
  getRecommendedMatches,
  getMinimumMaxParticipantsForType,
  getMinimumMinParticipantsForType,
} from "./participantUtils";

// Date/time utilities
export {
  formatDateForLogging,
  createDateWithTime,
  addHours,
  getMaxDate,
} from "./dateTimeUtils";

// Logging utilities
export {
  createFormLogger,
  logger,
  scheduleLogger,
  participantLogger,
  contractLogger,
  transactionLogger,
} from "./formLogger";

// Form synchronization utilities
export {
  areFormValuesEqual,
  useSyncDirection,
  useDebouncedCallback,
  useStableValue,
  useFormWatcher,
  useValidationBatcher,
} from "./formSyncUtils";

// Re-export types
export type { LogData } from "./formLogger";
export type { SyncDirection } from "./formSyncUtils";
