import { and, like, eq, ne, inArray, gt, lte, or, isNull } from "drizzle-orm";
import { hyperlogues } from "@/db/schema";
import { HyperlogueStatus } from "../constants";
import { ModerationStatus } from "@/app/lib/types/moderation";

export function titleSearch(query: string) {
  const titleMatch = like(hyperlogues.title, `%${query}%`);
  if (!query) {
    return titleMatch;
  }
  return and(
    titleMatch,
    or(isNull(hyperlogues.moderationStatus), ne(hyperlogues.moderationStatus, ModerationStatus.ISSUE_CONFIRMED))
  );
}

/**
 * Base query builder for hyperlogues with common filtering logic
 * This class helps build reusable, composable database queries
 */
export class HyperlogueQueryBuilder {
  private conditions: any[] = [];

  constructor(private baseQuery: string = '') {
    if (baseQuery) {
      this.conditions.push(titleSearch(baseQuery));
    }
  }

  withStatus(status: HyperlogueStatus | HyperlogueStatus[]) {
    if (Array.isArray(status)) {
      this.conditions.push(inArray(hyperlogues.status, status));
    } else {
      this.conditions.push(eq(hyperlogues.status, status));
    }
    return this;
  }

  excludeStatus(status: HyperlogueStatus | HyperlogueStatus[]) {
    if (Array.isArray(status)) {
      status.forEach(s => this.conditions.push(ne(hyperlogues.status, s)));
    } else {
      this.conditions.push(ne(hyperlogues.status, status));
    }
    return this;
  }

  withCreator(userId: string) {
    this.conditions.push(eq(hyperlogues.userId, userId));
    return this;
  }

  excludeCreator(userId: string) {
    this.conditions.push(ne(hyperlogues.userId, userId));
    return this;
  }

  withDeadlineAfter(date: string) {
    this.conditions.push(gt(hyperlogues.submissionDeadline, date));
    return this;
  }

  withDeadlineBefore(date: string) {
    this.conditions.push(lte(hyperlogues.submissionDeadline, date));
    return this;
  }

  withEvaluationAfter(date: string) {
    this.conditions.push(gt(hyperlogues.evaluationStartDate, date));
    return this;
  }

  withEvaluationBefore(date: string) {
    this.conditions.push(lte(hyperlogues.evaluationStartDate, date));
    return this;
  }

  withSubmissionDeadlineBefore(date: string) {
    this.conditions.push(lte(hyperlogues.submissionDeadline, date));
    return this;
  }

  withSubmissionDeadlineAfter(date: string) {
    this.conditions.push(gt(hyperlogues.submissionDeadline, date));
    return this;
  }

  withHyperlogueIds(ids: string[]) {
    if (ids.length > 0) {
      this.conditions.push(inArray(hyperlogues.id, ids));
    }
    return this;
  }

  build() {
    return this.conditions.length > 0 ? and(...this.conditions) : undefined;
  }
}
