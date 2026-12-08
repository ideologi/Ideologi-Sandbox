export enum FlagStatus {
  PENDING = "PENDING",
  RETRACTED = "RETRACTED",
  ISSUE_CONFIRMED = "ISSUE_CONFIRMED",
  ISSUE_DENIED = "ISSUE_DENIED",
}

export enum ModerationStatus {
  ISSUE_CONFIRMED = "ISSUE_CONFIRMED",
  ISSUE_DENIED = "ISSUE_DENIED",
}

export type ModerationDecision = "confirm" | "deny";

export const REDACTED_CONTENT_MESSAGE = "This content has been removed for a policy violation";

export function isModeratorDecided(status: string | null | undefined): boolean {
  return status === FlagStatus.ISSUE_CONFIRMED || status === FlagStatus.ISSUE_DENIED;
}

export interface FlagState {
  status: FlagStatus | null;
  canChange: boolean;
}

const ALLOWED_FROM: Record<ModerationDecision, FlagStatus[]> = {
  confirm: [FlagStatus.PENDING, FlagStatus.ISSUE_DENIED],
  deny: [FlagStatus.PENDING, FlagStatus.ISSUE_CONFIRMED],
};

export function canApplyDecision(status: string | null, decision: ModerationDecision): boolean {
  return ALLOWED_FROM[decision].includes(status as FlagStatus);
}

export interface ModerationReport {
  id: string;
  userId: string;
  hyperlogueId: string;
  flaggedInsightId: string | null;
  reason: string | null;
  status: string | null;
  createdAt: string;
  hyperlogueTitle: string | null;
  hyperlogueDescription: string | null;
  hyperlogueModerationStatus: string | null;
  hyperlogueStatus: string | null;
  insightTitle: string | null;
  insightDescription: string | null;
  insightModerationStatus: string | null;
}
