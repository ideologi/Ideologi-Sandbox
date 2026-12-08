import { z } from "zod";

export const FormSchema = z.object({
  userId: z.string(),
  hyperlogueId: z.string(),
  title: z.string().min(1, "Title cannot be empty").max(200, "Title is too long"),
  description: z
    .string()
    .min(1, "Description cannot be empty")
    .max(5000, "Description is too long"),
});

export const JoinHyperlogue = FormSchema.omit({
  userId: true,
  hyperlogueId: true,
});

export type JoinHyperlogueForm = z.infer<typeof JoinHyperlogue>;

export type HyperlogueState = {
  errors?: {
    title?: string[];
    description?: string[];
  };
  message?: string | null;
  success: boolean;
  submissionId?: string;
};

export const CreateFormSchema = z.object({
  isWeb3: z.boolean().optional().default(false),
  payoutToken: z.string().optional(),
  payoutAmount: z.string().optional().default("100"),
  entranceFee: z.string().optional().default("10"),
  step: z.number(),
  userId: z.string(),
  hyperlogueId: z.string(),
  title: z.string().min(1, "Title cannot be empty").max(200, "Title is too long"),
  description: z
    .string()
    .min(1, "Description cannot be empty")
    .max(5000, "Description is too long"),
  minParticipants: z
    .string()
    .refine((val) => !isNaN(Number(val)) && Number(val) >= 3, {
      message: "Minimum participants must be at least 3",
    }),
  submissionDeadline: z.date({
    required_error: "Submission deadline is required",
    invalid_type_error: "Submission deadline must be a valid date",
  }),
  evaluationStartDate: z.date({
    required_error: "Evaluation start date is required",
    invalid_type_error: "Evaluation start date must be a valid date",
  }),
  evaluationPhaseLength: z
    .string()
    .min(1, "Evaluation phase length cannot be empty")
    .refine((val) => !isNaN(Number(val)) && Number(val) >= 0, {
      message: "Evaluation phase length must be a non-negative number",
    }),
  evaluationsPerParticipant: z
    .string()
    .refine(
      (val) => !isNaN(Number(val)) && Number(val) >= 1 && Number(val) <= 7,
      {
        message: "Evaluations per participant must be between 1 and 7",
      }
    ),
});

export const CreateHyperlogue = CreateFormSchema.omit({
  userId: true,
  hyperlogueId: true,
});

export type HyperlogueFormData = z.infer<typeof CreateHyperlogue>;

export type CreateHyperlogueState = {
  errors?: {
    title?: string[];
    description?: string[];
    minParticipants?: string[];
    submissionDeadline?: string[];
    evaluationStartDate?: string[];
    evaluationPhaseLength?: string[];
    evaluationsPerParticipant?: string[];
  };
  message?: string | null;
  id?: string | null;
};
