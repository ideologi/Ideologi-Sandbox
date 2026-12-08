export const dynamic = 'force-dynamic';

import { db } from "@/db";
import { hyperlogues, users } from "@/db/schema";
import { and, asc, desc, eq, ilike, or, type SQL } from "drizzle-orm";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { validateAdminAccess } from "@/app/lib/server/utils";
import { canAccessPage } from "@/app/lib/admin-roles";
import { hasRole, ROLES } from "@/app/lib/server/contract-roles";
import { redirect } from "next/navigation";
import { HyperlogueStatus } from "@/app/lib/types/hyperlogue";
import { revalidatePath } from "next/cache";
import { HyperlogueRow } from "./hyperlogue-row";
import { HyperlogueFilters } from "./hyperlogue-filters";
import { hyperlogueApprovedNotification, hyperlogueRejectedNotification, userFollowingNotification } from "@/app/services/email/emailService";
import { isHash, keccak256, parseEventLogs, toBytes } from "viem";
import { publicClient } from "@/app/lib/server/public-client";
import { HyperLogue_ABI, HyperLogue_ADDRESS } from "@/app/lib/contract";
import { recordRefundEvents } from "@/app/lib/server/refunds";

async function getHyperlogues(searchParams: {
  search?: string;
  status?: string;
  sortBy?: string;
  sortOrder?: string;
}) {
  const conditions: SQL[] = [];

  if (searchParams.search) {
    const searchCondition = or(
      ilike(hyperlogues.title, `%${searchParams.search}%`),
      ilike(hyperlogues.description, `%${searchParams.search}%`)
    );
    if (searchCondition) conditions.push(searchCondition);
  }

  if (searchParams.status && searchParams.status !== 'all') {
    conditions.push(eq(hyperlogues.status, searchParams.status as HyperlogueStatus));
  }

  let query = db
    .select({
      id: hyperlogues.id,
      userId: hyperlogues.userId,
      title: hyperlogues.title,
      slug: hyperlogues.slug,
      description: hyperlogues.description,
      isPublic: hyperlogues.isPublic,
      isPaid: hyperlogues.isPaid,
      license: hyperlogues.license,
      amount: hyperlogues.amount,
      payoutAmount: hyperlogues.payoutAmount,
      entranceFee: hyperlogues.entranceFee,
      initiatorContribution: hyperlogues.initiatorContribution,
      participationContributionMinimum: hyperlogues.participationContributionMinimum,
      payoutToken: hyperlogues.payoutToken,
      payoutTokenDecimals: hyperlogues.payoutTokenDecimals,
      payoutTokenSymbol: hyperlogues.payoutTokenSymbol,
      displayAmount: hyperlogues.displayAmount,
      merkleRoot: hyperlogues.merkleRoot,
      isPayoutRootPosted: hyperlogues.isPayoutRootPosted,
      minParticipants: hyperlogues.minParticipants,
      matchesToEvaluate: hyperlogues.matchesToEvaluate,
      evaluationsPerParticipant: hyperlogues.evaluationsPerParticipant,
      submissionDeadline: hyperlogues.submissionDeadline,
      evaluationStartDate: hyperlogues.evaluationStartDate,
      evaluationCompletionDate: hyperlogues.evaluationCompletionDate,
      insightPublishingDate: hyperlogues.insightPublishingDate,
      evaluationPhaseLength: hyperlogues.evaluationPhaseLength,
      status: hyperlogues.status,
      moderationStatus: hyperlogues.moderationStatus,
      lastNotifiedStatus: hyperlogues.lastNotifiedStatus,
      pairingComplete: hyperlogues.pairingComplete,
      participantCount: hyperlogues.participantCount,
      claimStatus: hyperlogues.claimStatus,
      lastClaimIndex: hyperlogues.lastClaimIndex,
      createdAt: hyperlogues.createdAt,
      updatedAt: hyperlogues.updatedAt,
      creator: {
        id: users.privyId,
        username: users.username,
      },
    })
    .from(hyperlogues)
    .leftJoin(users, eq(hyperlogues.userId, users.privyId))
    .where(and(...conditions))
    .$dynamic();

  // Apply sorting
  const sortField = searchParams.sortBy || 'createdAt';
  const sortOrder = searchParams.sortOrder === 'asc' ? asc : desc;

  switch (sortField) {
    case 'title':
      query = query.orderBy(sortOrder(hyperlogues.title));
      break;
    case 'participantCount':
      query = query.orderBy(sortOrder(hyperlogues.participantCount));
      break;
    default:
      query = query.orderBy(sortOrder(hyperlogues.createdAt));
  }

  return await query;
}

async function recordRejectionRefund(id: string, rejectTxHash: string) {
  if (!isHash(rejectTxHash)) {
    throw new Error("Invalid rejection transaction hash");
  }

  const receipt = await publicClient.getTransactionReceipt({ hash: rejectTxHash });
  const contractLogs = receipt.logs.filter(
    (log) => log.address.toLowerCase() === HyperLogue_ADDRESS.toLowerCase()
  );
  const idTopic = keccak256(toBytes(id));
  const rejectedThisHyperlogue = parseEventLogs({
    abi: HyperLogue_ABI,
    eventName: "HyperlogueRejected",
    logs: contractLogs,
  }).some((event) => event.args.id === idTopic);

  if (!rejectedThisHyperlogue) {
    throw new Error(`Transaction ${rejectTxHash} did not reject hyperlogue ${id}`);
  }

  const onchain = await publicClient.readContract({
    address: HyperLogue_ADDRESS,
    abi: HyperLogue_ABI,
    functionName: "getHyperlogue",
    args: [id],
  });

  await recordRefundEvents(id, onchain.creator, onchain.contributionFeePercentage, rejectTxHash, contractLogs);
}

async function updateHyperlogueStatus(id: string, status: HyperlogueStatus, rejectTxHash?: `0x${string}`) {
  "use server";

  // Validate admin access using contract-based roles
  const { isAuthorized } = await validateAdminAccess();
  if (!isAuthorized) {
    throw new Error("Unauthorized - admin access required");
  }

  // First, fetch the hyperlogue details
  const hyperlogueResult = await db
    .select()
    .from(hyperlogues)
    .where(eq(hyperlogues.id, id));

  if (!hyperlogueResult || hyperlogueResult.length === 0) {
    throw new Error("Hyperlogue not found");
  }

  const hyperlogue = hyperlogueResult[0];

  // Validate that submission deadline hasn't passed when approving
  if (status === HyperlogueStatus.PUBLISHED) {
    if (hyperlogue.submissionDeadline) {
      const deadline = new Date(hyperlogue.submissionDeadline);
      const now = new Date();
      
      if (!isNaN(deadline.getTime()) && deadline <= now) {
        throw new Error("Cannot approve: submission deadline has already passed. This hyperlogue will be processed automatically.");
      }
    }
  }

  // Validate that hyperlogue can still be rejected
  if (status === HyperlogueStatus.REJECTED) {
    // Check if evaluation has already started
    if (hyperlogue.evaluationStartDate) {
      const evalStartDate = new Date(hyperlogue.evaluationStartDate);
      const now = new Date();
      
      if (!isNaN(evalStartDate.getTime()) && evalStartDate <= now) {
        throw new Error("Cannot reject: evaluation period has already started.");
      }
    }

    // Check if participants have already joined
    if (hyperlogue.participantCount && hyperlogue.participantCount > 0) {
      throw new Error("Cannot reject: participants have already joined this hyperlogue.");
    }

    // Check if hyperlogue is already in a terminal state
    const terminalStatuses = [
      HyperlogueStatus.REJECTED,
      HyperlogueStatus.CANCELLED,
      HyperlogueStatus.COMPLETED,
      HyperlogueStatus.REFUNDED
    ];
    if (terminalStatuses.includes(hyperlogue.status as HyperlogueStatus)) {
      throw new Error(`Cannot reject: hyperlogue is already in ${hyperlogue.status} status.`);
    }
  }

  // Update the hyperlogue status in the database
  await db
    .update(hyperlogues)
    .set({
      status,
      updatedAt: new Date().toISOString()
    })
    .where(eq(hyperlogues.id, id));

  // Send notifications based on status change
  if (status === HyperlogueStatus.PUBLISHED) {
    await hyperlogueApprovedNotification(id)
      .catch(error => console.error(`Error sending approval notification for hyperlogue ${id}:`, error));
    await userFollowingNotification(hyperlogue.userId, "create", id)
      .catch(error => console.error(`Error sending under creation notification for hyperlogue ${id}:`, error));
  } else if (status === HyperlogueStatus.REJECTED) {
    // The on-chain rejection refunds the creator; save that refund as a transaction
    if (rejectTxHash) {
      await recordRejectionRefund(id, rejectTxHash)
        .catch(error => console.error(`Error recording the creator refund for rejected hyperlogue ${id}:`, error));
    }
    await hyperlogueRejectedNotification(id)
      .catch(error => console.error(`Error sending rejection notification for hyperlogue ${id}:`, error));
  }

  revalidatePath("/admin/hyperlogues");
}

export default async function AdminHyperlogues(
  props: {
    searchParams: Promise<{ search?: string; status?: string; sortBy?: string; sortOrder?: string }>;
  }
) {
  const searchParams = await props.searchParams;
  const { isAuthorized, dbRole, walletAddress } = await validateAdminAccess();
  if (!isAuthorized || !dbRole || !canAccessPage(dbRole, "/admin/hyperlogues")) {
    redirect("/");
  }

  // Check on-chain moderator role — only moderators can approve/reject on-chain
  const canModerate = walletAddress
    ? await hasRole(walletAddress, ROLES.MODERATOR_ROLE)
    : false;

  const hyperlogueList = await getHyperlogues(searchParams);

  return (
    <div className="container py-6">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Hyperlogues</h1>
        <Link href="/admin">
          <Button variant="outline">Back to Dashboard</Button>
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Hyperlogues</CardTitle>
        </CardHeader>
        <CardContent>
          <HyperlogueFilters />
          <div className="space-y-4">
            {hyperlogueList.map((hyperlogue) => (
              <HyperlogueRow
                key={hyperlogue.id}
                canModerate={canModerate}
                hyperlogue={{
                  ...hyperlogue,
                  description: hyperlogue.description || '',
                  title: hyperlogue.title || '',
                  isPublic: hyperlogue.isPublic || false,
                  isPaid: hyperlogue.isPaid || false,
                  license: hyperlogue.license || '',
                  amount: hyperlogue.amount || '',
                  payoutAmount: hyperlogue.payoutAmount || '',
                  entranceFee: hyperlogue.entranceFee || '',
                  initiatorContribution: hyperlogue.initiatorContribution || '',
                  participationContributionMinimum: hyperlogue.participationContributionMinimum || '',
                  payoutToken: hyperlogue.payoutToken || '',
                  payoutTokenDecimals: hyperlogue.payoutTokenDecimals || 0,
                  payoutTokenSymbol: hyperlogue.payoutTokenSymbol || '',
                  displayAmount: hyperlogue.displayAmount || '',
                  merkleRoot: hyperlogue.merkleRoot || '',
                  isPayoutRootPosted: hyperlogue.isPayoutRootPosted || false,
                  minParticipants: hyperlogue.minParticipants || 0,
                  matchesToEvaluate: hyperlogue.matchesToEvaluate || 0,
                  evaluationsPerParticipant: hyperlogue.evaluationsPerParticipant || 0,
                  submissionDeadline: hyperlogue.submissionDeadline || '',
                  evaluationStartDate: hyperlogue.evaluationStartDate || '',
                  evaluationCompletionDate: hyperlogue.evaluationCompletionDate || '',
                  insightPublishingDate: hyperlogue.insightPublishingDate || '',
                  evaluationPhaseLength: hyperlogue.evaluationPhaseLength || 0,
                  lastNotifiedStatus: hyperlogue.lastNotifiedStatus || '',
                  pairingComplete: hyperlogue.pairingComplete || false,
                  claimStatus: hyperlogue.claimStatus || '',
                  lastClaimIndex: hyperlogue.lastClaimIndex || 0,
                  slug: hyperlogue.slug || '',
                  status: hyperlogue.status as HyperlogueStatus || HyperlogueStatus.DRAFT,
                  participantCount: hyperlogue.participantCount || 0,
                  creator: hyperlogue.creator ? {
                    id: hyperlogue.creator.id,
                    username: hyperlogue.creator.username || 'Unknown'
                  } : undefined
                }}
                onUpdateStatus={updateHyperlogueStatus}
              />
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
