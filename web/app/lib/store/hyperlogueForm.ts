import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  HyperlogueFormData,
  Schedule,
  DateTimeField,
  HyperlogueStatus
} from "@/app/lib/types/hyperlogue";
import { getInitialScheduleTimes } from "@/app/lib/dateHelpers";
import { saveDraft, loadDraft, type SaveDraftRequest } from "@/app/services/hyperlogue/hyperlogueService";
import { getUserDraftHyperlogues } from "@/app/lib/query/user";

interface AsyncState {
  isLoading: boolean;
  error: string | null;
  lastOperation: string | null;
}

export interface DraftHyperlogue {
  id: string;
  title: string | null;
  description: string | null;
  status: HyperlogueStatus;
  minParticipants: number | null;
  matchesToEvaluate: number | null;
  participantCount: number;
  payoutAmount: number | undefined;
  payoutTokenSymbol: string | undefined;
  submissionDeadline: string | undefined;
  hyperlogueType: string | undefined;
  agencyFeePercentage: string | undefined;
  initiatorContribution: string | undefined;
  participationContributionMinimum: string | undefined;
  participationToken: string | undefined;
  participationTokenDecimals: number | undefined;
  participationTokenSymbol: string | undefined;
  participationContributionAmount: string | undefined;
  initiatorToken: string | undefined;
  initiatorTokenDecimals: number | undefined;
  initiatorTokenSymbol: string | undefined;
}

interface HyperlogueFormState {
  formData: Partial<HyperlogueFormData>;
  hyperlogueId: string | null;
  isDirty: boolean;
  isValid: boolean;
  currentStep: number;
  asyncState: AsyncState;
  
  // Draft list management
  draftList: DraftHyperlogue[];
  
  updateFormData: (data: Partial<HyperlogueFormData>) => void;
  setHyperlogueId: (id: string | null) => void;
  setFormStatus: (dirty: boolean, valid: boolean) => void;
  resetForm: () => void;
  setStep: (step: number) => void;
  clearError: () => void;
  saveAsDraft: () => Promise<boolean>;
  loadDraftById: (id: string) => Promise<boolean>;
  loadDraftList: (userId: string) => Promise<boolean>;
}

const INITIAL_DATE = new Date();

function parseDateTimeField(field: any): DateTimeField {
  return {
    date: new Date(field.date),
    time: new Date(field.time),
  };
}

function parseSchedule(schedule: any): Schedule {
  return {
    submissionPeriod: parseDateTimeField(schedule.submissionPeriod),
    evaluationStart: parseDateTimeField(schedule.evaluationStart),
    evaluationEnd: parseDateTimeField(schedule.evaluationEnd),
    insightPublishing: parseDateTimeField(schedule.insightPublishing),
    tokenRedemption: schedule.tokenRedemption ? parseDateTimeField(schedule.tokenRedemption) : undefined,
  };
}

const defaultFormData: Partial<HyperlogueFormData> = {
  inquest: "",
  description: "",
  hyperlogueType: "crowdfund" as const,
  minParticipants: undefined,
  maxParticipants: undefined,
  matchesToEvaluate: 3,
  licenses: ["cc4"],
  financials: {
    token: "", // Empty default token so HyperlogueCreationForm can set it to the first supported token
    initiatorContribution: "",
    participationContribution: "",
    agencyFee: "0",
    payoutAmount: "",
    payoutToken: "", // Empty default payout token
    payoutTokenDecimals: 6,
    // Token Exchange fields
    participationToken: "",
    participationTokenDecimals: undefined,
    participationTokenSymbol: "",
    participationContributionAmount: "",
    initiatorToken: "",
    initiatorTokenDecimals: undefined,
    initiatorTokenSymbol: "",
  },
  schedule: getInitialScheduleTimes(INITIAL_DATE),
  status: HyperlogueStatus.UNPUBLISHED,
};

export const useHyperlogueForm = create<HyperlogueFormState>()(
  persist(
    (set, get) => ({
      formData: defaultFormData,
      hyperlogueId: null, // Initialize as null
      isDirty: false,
      isValid: false,
      currentStep: 0,
      asyncState: {
        isLoading: false,
        error: null,
        lastOperation: null,
      },
      draftList: [],

      updateFormData: (data) =>
        set((state) => ({
          formData: {
            ...state.formData,
            ...data,
            schedule: data.schedule
              ? {
                ...state.formData.schedule,
                ...data.schedule,
              }
              : state.formData.schedule,
          },
          isDirty: true,
        })),

      setHyperlogueId: (id) => set({ hyperlogueId: id }),
      setFormStatus: (dirty, valid) => set({ isDirty: dirty, isValid: valid }),
      setStep: (step) => set({ currentStep: step }),

      clearError: () =>
        set((state) => ({
          asyncState: {
            ...state.asyncState,
            error: null,
          },
        })),

      saveAsDraft: async () => {
        const state = get();

        // Validate required fields
        if (!state.formData.inquest) {
          set((state) => ({
            asyncState: {
              isLoading: false,
              error: "Title is required for draft",
              lastOperation: "saveAsDraft",
            },
          }));
          return false;
        }

        // Set loading state
        set((state) => ({
          asyncState: {
            isLoading: true,
            error: null,
            lastOperation: "saveAsDraft",
          },
        }));

        try {
          const request: SaveDraftRequest = {
            formData: state.formData,
            hyperlogueId: state.hyperlogueId,
          };

          const response = await saveDraft(request);

          if (response.success && response.data) {
            set((state) => ({
              hyperlogueId: response.data!.id,
              asyncState: {
                isLoading: false,
                error: null,
                lastOperation: "saveAsDraft",
              },
            }));
            return true;
          } else {
            throw new Error(response.message || "Failed to save draft");
          }
        } catch (error) {
          console.error("Failed to save draft:", error);
          set((state) => ({
            asyncState: {
              isLoading: false,
              error: error instanceof Error ? error.message : "Failed to save draft. Please try again.",
              lastOperation: "saveAsDraft",
            },
          }));
          return false;
        }
      },

      loadDraftById: async (id: string) => {
        // Set loading state
        set((state) => ({
          asyncState: {
            isLoading: true,
            error: null,
            lastOperation: "loadDraft",
          },
        }));

        try {
          const response = await loadDraft(id);

          if (response.success && response.data) {
            set((state) => ({
              formData: response.data!.formData,
              hyperlogueId: id,
              isDirty: false,
              asyncState: {
                isLoading: false,
                error: null,
                lastOperation: "loadDraft",
              },
            }));
            return true;
          } else {
            throw new Error(response.message || "Failed to load draft");
          }
        } catch (error) {
          console.error("Failed to load draft:", error);
          set((state) => ({
            asyncState: {
              isLoading: false,
              error: error instanceof Error ? error.message : "Failed to load draft. Please try again.",
              lastOperation: "loadDraft",
            },
          }));
          return false;
        }
      },

      loadDraftList: async (userId: string) => {
        // Set loading state
        set((state) => ({
          asyncState: {
            isLoading: true,
            error: null,
            lastOperation: "loadDraftList",
          },
        }));

        try {
          const draftHyperlogues = await getUserDraftHyperlogues(userId);
          
          set((state) => ({
            draftList: draftHyperlogues,
            asyncState: {
              isLoading: false,
              error: null,
              lastOperation: "loadDraftList",
            },
          }));
          return true;
        } catch (error) {
          console.error("Failed to load draft list:", error);
          set((state) => ({
            asyncState: {
              isLoading: false,
              error: error instanceof Error ? error.message : "Failed to load draft list. Please try again.",
              lastOperation: "loadDraftList",
            },
          }));
          return false;
        }
      },

      resetForm: () =>
        set({
          formData: defaultFormData,
          hyperlogueId: null,
          isDirty: false,
          isValid: false,
          currentStep: 0,
          draftList: [],
          asyncState: {
            isLoading: false,
            error: null,
            lastOperation: null,
          },
        }),
    }),
    {
      name: "hyperlogue-form-storage",
      storage: {
        getItem: (name) => {
          const str = localStorage.getItem(name);
          if (!str) return null;

          const data = JSON.parse(str);
          if (data.state?.formData?.schedule) {
            data.state.formData.schedule = parseSchedule(
              data.state.formData.schedule
            );
          }

          // Mark data for async validation after store initialization
          if (data.state?.formData?.financials) {
            data.needsTokenValidation = true;
          }

          return data;
        },
        setItem: (name, value) =>
          localStorage.setItem(name, JSON.stringify(value)),
        removeItem: (name) => localStorage.removeItem(name),
      },
    }
  )
);
