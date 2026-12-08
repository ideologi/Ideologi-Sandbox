/**
 * Custom hooks for Hyperlogue creation form
 * 
 * This index file exports all custom hooks for easy importing
 * throughout the hyperlogue creation form components.
 */

// Contract and data management hooks
export { useContractData } from './useContractData';
export { useFormSynchronization } from './useFormSynchronization';

// Form validation and schema hooks
export { useHyperlogueValidation } from './useHyperlogueValidation';

// Schedule management hooks
export { useScheduleManagement } from './useScheduleManagement';

// Participant validation hooks
export { useParticipantValidation } from './useParticipantValidation';

// Publishing workflow hooks
export { usePublishHyperlogue } from './usePublishHyperlogue';

// Re-export common types for convenience
export type { UseFormReturn } from 'react-hook-form';
export type { HyperlogueFormData, Schedule } from '../../../../app/lib/types/hyperlogue';