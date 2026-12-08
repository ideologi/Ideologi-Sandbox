import { db } from "@/db";
import { hyperlogueFlags, hyperlogues, submissions } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import ModerationClientWrapper from "@/components/admin/moderation/ModerationClientWrapper";
import { validateAdminAccess } from "@/app/lib/server/utils";
import { canAccessPage } from "@/app/lib/admin-roles";
import { redirect } from "next/navigation";
import type { ModerationReport } from "@/app/lib/types/moderation";

export const dynamic = 'force-dynamic';

export default async function ModerationPage(props: {
  searchParams: Promise<{ report?: string }>;
}) {
  const { report } = await props.searchParams;
  const { isAuthorized, dbRole } = await validateAdminAccess();
  if (!isAuthorized || !dbRole || !canAccessPage(dbRole, "/admin/moderation")) {
    redirect("/");
  }

  const reports: ModerationReport[] = await db
    .select({
      id: hyperlogueFlags.id,
      userId: hyperlogueFlags.userId,
      hyperlogueId: hyperlogueFlags.hyperlogueId,
      flaggedInsightId: hyperlogueFlags.flaggedInsightId,
      reason: hyperlogueFlags.reason,
      status: hyperlogueFlags.status,
      createdAt: hyperlogueFlags.createdAt,
      hyperlogueTitle: hyperlogues.title,
      hyperlogueDescription: hyperlogues.description,
      hyperlogueModerationStatus: hyperlogues.moderationStatus,
      hyperlogueStatus: hyperlogues.status,
      insightTitle: submissions.title,
      insightDescription: submissions.description,
      insightModerationStatus: submissions.moderationStatus,
    })
    .from(hyperlogueFlags)
    .leftJoin(hyperlogues, eq(hyperlogueFlags.hyperlogueId, hyperlogues.id))
    .leftJoin(submissions, eq(hyperlogueFlags.flaggedInsightId, submissions.id))
    .orderBy(desc(hyperlogueFlags.createdAt));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-3xl font-bold tracking-tight">
          Content Moderation
        </h2>
      </div>
      <ModerationClientWrapper reports={reports} initialReportId={report ?? null} />
    </div>
  );
}
