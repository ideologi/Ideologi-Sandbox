import "server-only";

import { sql, type AnyColumn, type SQL } from "drizzle-orm";
import { ModerationStatus, REDACTED_CONTENT_MESSAGE } from "@/app/lib/types/moderation";

export function isRedacted(moderationStatus: string | null | undefined): boolean {
  return moderationStatus === ModerationStatus.ISSUE_CONFIRMED;
}

export function redactedColumn<T extends string | null>(column: AnyColumn, moderationStatus: AnyColumn): SQL<T> {
  return sql<T>`CASE WHEN ${moderationStatus} = ${ModerationStatus.ISSUE_CONFIRMED} THEN ${REDACTED_CONTENT_MESSAGE} ELSE ${column} END`;
}

export const rawContentColumns = { title: false, description: false } as const;

type ContentFields = {
  title: AnyColumn;
  description: AnyColumn;
  moderationStatus: AnyColumn;
};

export function hyperlogueContentExtras(fields: ContentFields) {
  return {
    title: redactedColumn<string>(fields.title, fields.moderationStatus).as("title"),
    description: redactedColumn<string | null>(fields.description, fields.moderationStatus).as("description"),
  };
}

export function submissionContentExtras(fields: ContentFields) {
  return {
    title: redactedColumn<string | null>(fields.title, fields.moderationStatus).as("title"),
    description: redactedColumn<string | null>(fields.description, fields.moderationStatus).as("description"),
  };
}

export function redactContent<T extends { moderationStatus?: string | null }>(record: T): T {
  if (!isRedacted(record.moderationStatus)) {
    return record;
  }

  const redacted: T = { ...record };
  if ("title" in redacted) {
    (redacted as Record<string, unknown>).title = REDACTED_CONTENT_MESSAGE;
  }
  if ("description" in redacted) {
    (redacted as Record<string, unknown>).description = REDACTED_CONTENT_MESSAGE;
  }
  return redacted;
}

export function redactText(text: string, moderationStatus: string | null | undefined): string;
export function redactText(text: string | null, moderationStatus: string | null | undefined): string | null;
export function redactText(text: string | null, moderationStatus: string | null | undefined): string | null {
  return isRedacted(moderationStatus) ? REDACTED_CONTENT_MESSAGE : text;
}
