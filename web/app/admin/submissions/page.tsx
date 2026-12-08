import { db } from "@/db";
import { submissions, users, hyperlogues } from "@/db/schema";
import { desc, eq, and, or, ilike, asc, type SQL } from "drizzle-orm";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate } from "@/app/lib/utils";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { validateAdminAccess } from "@/app/lib/server/utils";
import { canAccessPage } from "@/app/lib/admin-roles";
import { redirect } from "next/navigation";
import { SubmissionRow } from "./submission-row";
import { SubmissionFilters } from "@/app/ui/admin/SubmissionFilters";
import SubmissionsTable from "@/app/ui/admin/SubmissionsTable";

export const dynamic = 'force-dynamic';

async function getSubmissions(searchParams: {
  search?: string;
  claimStatus?: string;
  sortBy?: string;
  sortOrder?: string;
}) {
  const conditions: SQL[] = [];

  if (searchParams.search) {
    const searchCondition = or(
      ilike(submissions.title, `%${searchParams.search}%`),
      ilike(submissions.description, `%${searchParams.search}%`),
      ilike(hyperlogues.title, `%${searchParams.search}%`),
      ilike(users.username, `%${searchParams.search}%`)
    );
    if (searchCondition) conditions.push(searchCondition);
  }

  if (searchParams.claimStatus && searchParams.claimStatus !== 'all') {
    conditions.push(eq(submissions.claimStatus, searchParams.claimStatus));
  }

  let query = db
    .select({
      id: submissions.id,
      title: submissions.title,
      description: submissions.description,
      createdAt: submissions.createdAt,
      mindshare: submissions.mindshare,
      rewardAmount: submissions.rewardAmount,
      claimStatus: submissions.claimStatus,
      moderationStatus: submissions.moderationStatus,
      updatedAt: submissions.updatedAt,
      hyperlogue: {
        id: hyperlogues.id,
        title: hyperlogues.title,
      },
      user: {
        id: users.privyId,
        username: users.username,
      },
    })
    .from(submissions)
    .leftJoin(users, eq(submissions.userId, users.privyId))
    .leftJoin(hyperlogues, eq(submissions.hyperlogueId, hyperlogues.id))
    .where(and(...conditions))
    .$dynamic();

  // Apply sorting
  const sortField = searchParams.sortBy || 'createdAt';
  const sortOrderDirection = searchParams.sortOrder === 'asc' ? asc : desc;

  switch (sortField) {
    case 'title':
      query = query.orderBy(sortOrderDirection(submissions.title));
      break;
    case 'mindshare':
      query = query.orderBy(sortOrderDirection(submissions.mindshare));
      break;
    case 'rewardAmount':
      query = query.orderBy(sortOrderDirection(submissions.rewardAmount));
      break;
    case 'claimStatus':
      query = query.orderBy(sortOrderDirection(submissions.claimStatus));
      break;
    case 'updatedAt':
      query = query.orderBy(sortOrderDirection(submissions.updatedAt));
      break;
    default:
      query = query.orderBy(sortOrderDirection(submissions.createdAt));
  }

  const submissionResults = await query;

  // Transform the data to match expected types
  return submissionResults.map(sub => ({
    id: sub.id,
    title: sub.title ?? "Untitled",  // Provide default for null title
    description: sub.description ?? "",
    createdAt: sub.createdAt,
    updatedAt: sub.updatedAt,
    mindshare: sub.mindshare ?? undefined,
    rewardAmount: sub.rewardAmount ?? undefined,
    claimStatus: sub.claimStatus ?? "NOT_CLAIMED",
    moderationStatus: sub.moderationStatus,
    hyperlogue: sub.hyperlogue?.id && sub.hyperlogue.title ? {
      id: sub.hyperlogue.id,
      title: sub.hyperlogue.title
    } : undefined,
    user: sub.user?.id && sub.user.username ? {
      id: sub.user.id,
      username: sub.user.username
    } : undefined
  }));
}

export default async function AdminSubmissions({
  searchParams,
}: {
  searchParams: Promise<{
    search?: string;
    claimStatus?: string;
    sortBy?: string;
    sortOrder?: string;
  }>;
}) {
  const { isAuthorized, dbRole } = await validateAdminAccess();
  if (!isAuthorized || !dbRole || !canAccessPage(dbRole, "/admin/submissions")) {
    redirect("/");
  }
  const params = await searchParams;

  const submissionList = await getSubmissions(params);

  return (
    <div className="container py-6">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Submissions</h1>
        <Link href="/admin">
          <Button variant="outline">Back to Dashboard</Button>
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Submissions ({submissionList.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <SubmissionFilters />
          <SubmissionsTable submissions={submissionList} />
        </CardContent>
      </Card>
    </div>
  );
}
