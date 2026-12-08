import * as z from "zod";
import { HyperlogueCategory } from "../constants";

// Import participant validation utilities
const calculateMaxAllowedPairs = (participantCount: number): number => {
  if (participantCount === 0) {
    return 0;
  }
  const isEven = participantCount % 2 === 0;
  const mathematicalMaxPairs = isEven
    ? participantCount / 2
    : Math.floor((participantCount - 1) / 2);
  return Math.min(10, mathematicalMaxPairs);
};

export enum HyperlogueStatus {
  DRAFT = "DRAFT",
  PUBLISHED = "PUBLISHED",
  EVALUATING = "EVALUATING",
  EVALUATION_COMPLETE = "EVALUATION_COMPLETE",
  COMPLETED = "COMPLETED",
  CANCELLED = "CANCELLED",
  UNPUBLISHED = "UNPUBLISHED",
  REFUNDED = "REFUNDED",
  REJECTED = "REJECTED",
}

// SUbmitted for Unpublished
// Declined field for denied hls

export const licenseOptions = [
  {
    id: "cc4",
    title: "Creative Commons Attribution 4.0 Attribution-NonCommercial-ShareAlike",
    description: "Allows distribution with attribution",
  },
] as const;

export type LicenseOption = (typeof licenseOptions)[number];


const dateTimeFieldSchema = z.object({
  date: z.date(),
  time: z.date(),
});

const combineDateTime = (dateTime: { date: Date; time: Date }) => {
  return new Date(
    dateTime.date.getFullYear(),
    dateTime.date.getMonth(),
    dateTime.date.getDate(),
    dateTime.time.getHours(),
    dateTime.time.getMinutes()
  );
};

const scheduleSchema = z
  .object({
    submissionPeriod: dateTimeFieldSchema,
    evaluationStart: dateTimeFieldSchema,
    evaluationEnd: dateTimeFieldSchema,
    insightPublishing: dateTimeFieldSchema,
    tokenRedemption: dateTimeFieldSchema.optional(),
  })
  .superRefine((data, ctx) => {
    const submission = combineDateTime(data.submissionPeriod);
    const evalStart = combineDateTime(data.evaluationStart);
    const evalEnd = combineDateTime(data.evaluationEnd);
    const insightPublish = combineDateTime(data.insightPublishing);

    if (!(submission > new Date())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Submission period must be in the future",
        path: ["submissionPeriod"],
      });
    }

    if (!(evalStart > submission)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Evaluation period must start after submission period",
        path: ["evaluationStart"],
      });
    }

    if (!(evalEnd > evalStart)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Evaluation end must be after evaluation start",
        path: ["evaluationEnd"],
      });
    }

    if (!(insightPublish > evalEnd)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Insight publishing must be after evaluation end",
        path: ["insightPublishing"],
      });
    }


  });

export const createHyperlogueFormSchema = (minimumMaxParticipants: number = 1, minimumMinParticipants: number = 7) => z.object({
  inquest: z.string().min(1, { message: "Inquest title is required" }),
  description: z.string().min(1, { message: "Description is required" }),
  hyperlogueType: z.enum(["crowdfund", "token_exchange", "free"]).default("crowdfund"),
  minParticipants: z.number().min(minimumMinParticipants, { message: `Minimum ${minimumMinParticipants} participants required` }).max(100, { message: "Must be between 7 and 100" }),
  maxParticipants: z.number().min(minimumMaxParticipants, { message: `Minimum number of participants is ${minimumMaxParticipants}` }).max(1000, { message: "Maximum participants cannot exceed 1000" }),
  matchesToEvaluate: z.number().min(3, { message: "Minimum number of matches to evaluate is 3" }).max(10, { message: "Maximum number of matches to evaluate is 10" }).default(3),
  licenses: z.array(z.string()).min(1, { message: "At least one license is required" }),
  financials: z.object({
    token: z.string(),
    initiatorContribution: z.string(),
    participationContribution: z.string(),
    agencyFee: z.string().optional().transform(val => val || "0"),
    payoutAmount: z.string().default("0"),
    payoutToken: z.string().optional(),
    payoutTokenDecimals: z.number().optional(),
    // Token Exchange specific fields
    participationToken: z.string().optional(),
    participationTokenDecimals: z.number().optional(),
    participationTokenSymbol: z.string().optional(),
    participationContributionAmount: z.string().optional(),
    initiatorToken: z.string().optional(),
    initiatorTokenDecimals: z.number().optional(),
    initiatorTokenSymbol: z.string().optional(),
  }).transform(data => ({
    ...data,
    payoutAmount: data.initiatorContribution || "0"
  })),
  schedule: scheduleSchema,
  status: z.nativeEnum(HyperlogueStatus).default(HyperlogueStatus.UNPUBLISHED),
  isPaid: z.boolean().default(false)
}).superRefine((data, ctx) => {
  // Check max vs min relationship - but only if it makes logical sense
  // (Don't check if values are clearly invalid due to individual field minimums)
  if (data.maxParticipants <= data.minParticipants) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Maximum participants must be greater than minimum participants",
      path: ["maxParticipants"],
    });
  }

  // Conditional validation for financial fields based on hyperlogue type
  if (data.hyperlogueType === "crowdfund") {
    // Validate token selection for crowdfund only
    if (!data.financials.token || data.financials.token.trim() === "") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Token selection is required",
        path: ["financials", "token"],
      });
    }
  }

  if (data.hyperlogueType === "crowdfund" || data.hyperlogueType === "token_exchange") {

    // Validate initiator contribution
    const initContrib = parseFloat(data.financials.initiatorContribution || "0");
    if (!data.financials.initiatorContribution || data.financials.initiatorContribution.trim() === "" || isNaN(initContrib) || initContrib <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Initiator contribution is required and must be greater than 0",
        path: ["financials", "initiatorContribution"],
      });
    }

    // Validate participation contribution (only for crowdfund type)
    if (data.hyperlogueType === "crowdfund") {
      const partContrib = parseFloat(data.financials.participationContribution || "0");
      if (!data.financials.participationContribution || data.financials.participationContribution.trim() === "" || isNaN(partContrib) || partContrib < 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Participation contribution is required and must be greater than 0",
          path: ["financials", "participationContribution"],
        });
      }
    }

    // Additional validation for token_exchange type
    if (data.hyperlogueType === "token_exchange") {
      if (!data.financials.participationToken || data.financials.participationToken.trim() === "") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Participation token address is required for token exchange",
          path: ["financials", "participationToken"],
        });
      }

      if (!data.financials.initiatorToken || data.financials.initiatorToken.trim() === "") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Initiator token address is required for token exchange",
          path: ["financials", "initiatorToken"],
        });
      }

      const partContribAmount = parseFloat(data.financials.participationContributionAmount || "0");
      if (isNaN(partContribAmount) || partContribAmount <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Participation contribution amount is required and must be greater than 0",
          path: ["financials", "participationContributionAmount"],
        });
      }
    }
  }

  // Validate matchesToEvaluate relationship with minParticipants
  const maxAllowedMatches = calculateMaxAllowedPairs(data.minParticipants);
  if (data.matchesToEvaluate > maxAllowedMatches) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: `Maximum ${maxAllowedMatches} matches can be evaluated with ${data.minParticipants} participants`,
      path: ["matchesToEvaluate"],
    });
  }

  // Validate tokenRedemption requirement for token_exchange type
  if (data.hyperlogueType === "token_exchange") {
    if (!data.schedule.tokenRedemption) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Token redemption date is required for token exchange hyperlogues",
        path: ["schedule", "tokenRedemption"],
      });
    } else {
      // Validate token redemption date timing for token_exchange type
      const insightPublish = combineDateTime(data.schedule.insightPublishing);
      const tokenRedemption = combineDateTime(data.schedule.tokenRedemption);

      if (!(tokenRedemption > insightPublish)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Token redemption must be after insight publishing",
          path: ["schedule", "tokenRedemption"],
        });
      }
    }
  }
});

// Export static schema for backward compatibility
export const hyperlogueFormSchema = createHyperlogueFormSchema();

export type DateTimeField = z.infer<typeof dateTimeFieldSchema>;
export type Schedule = z.infer<typeof scheduleSchema>;
export type HyperlogueFormData = z.infer<typeof hyperlogueFormSchema>;
