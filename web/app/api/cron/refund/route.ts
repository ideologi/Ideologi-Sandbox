import { NextResponse } from "next/server";
import { and, eq, lte, lt, ne, or, isNull, notInArray } from "drizzle-orm";
import { db } from "@/db";
import { hyperlogues } from "@/db/schema";
import { zeroAddress } from "viem";
import { publicClient } from "@/app/lib/server/public-client";
import { HyperLogue_ABI, HyperLogue_ADDRESS } from "@/app/lib/contract";
import { HyperlogueCategory, HyperlogueStatus } from "@/app/lib/constants";
import { env } from "@/env";
import { getRefundWalletClient } from "@/app/lib/server/server.client";
import { recordRefundEvents } from "@/app/lib/server/refunds";

const BATCH_SIZE = 100;
const HYPERLOGUES_PER_CALL = 5;

type RefundRunResult =
  | { processed: true; refunded: number }
  | { processed: false; error: string };

// getHyperlogue returns a zeroed record for an unknown id instead of reverting.
async function getOnchainRefundDetails(hyperlogueId: string) {
  const record = await publicClient.readContract({
    address: HyperLogue_ADDRESS,
    abi: HyperLogue_ABI,
    functionName: "getHyperlogue",
    args: [hyperlogueId],
  });

  return record.creator === zeroAddress
    ? null
    : { creator: record.creator, contributionFeePercentage: record.contributionFeePercentage };
}

/** Batch start indexes for the participants not yet reached by an earlier run */
function planBatches(lastClaimIndex: number, participantCount: number) {
  const starts: number[] = [];
  for (let start = lastClaimIndex; start < participantCount; start += BATCH_SIZE) {
    starts.push(start);
  }
  // The creator is refunded on every call, so a run always makes at least one
  if (starts.length === 0) {
    starts.push(Math.min(lastClaimIndex, participantCount));
  }
  return starts;
}

async function refundHyperlogue(
  hyperlogueId: string,
  creator: string,
  contributionFeePercentage: number,
  lastClaimIndex: number,
): Promise<RefundRunResult> {
  try {
    const participants = await publicClient.readContract({
      address: HyperLogue_ADDRESS,
      abi: HyperLogue_ABI,
      functionName: "getParticipants",
      args: [hyperlogueId],
    });

    const refundWalletClient = await getRefundWalletClient();
    let refunded = 0;

    for (const start of planBatches(lastClaimIndex, participants.length)) {
      const { request } = await publicClient.simulateContract({
        address: HyperLogue_ADDRESS,
        abi: HyperLogue_ABI,
        functionName: "refundHyperlogue",
        args: [hyperlogueId, BigInt(start), BigInt(BATCH_SIZE), true],
      });

      const hash = await refundWalletClient.writeContract(request);
      const receipt = await publicClient.waitForTransactionReceipt({ hash });

      if (receipt.status !== "success") {
        throw new Error(`Refund transaction failed: ${hash}`);
      }

      const recorded = await recordRefundEvents(hyperlogueId, creator, contributionFeePercentage, hash, receipt.logs);
      refunded += recorded.refunded;

      if (start < participants.length) {
        await db
          .update(hyperlogues)
          .set({ lastClaimIndex: start + BATCH_SIZE })
          .where(eq(hyperlogues.id, hyperlogueId));
      }
    }

    await db
      .update(hyperlogues)
      .set({ claimStatus: "COMPLETED", status: HyperlogueStatus.REFUNDED })
      .where(eq(hyperlogues.id, hyperlogueId));

    return { processed: true, refunded };
  } catch (error) {
    console.error(`Error processing refunds for hyperlogue ${hyperlogueId}:`, error);
    return { processed: false, error: (error as Error).message };
  }
}

export async function POST(request: Request) {
  const authHeader = request.headers.get("Authorization");
  if (authHeader !== `Bearer ${env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const now = new Date().toUTCString();
    const eligibleHyperlogues = await db.query.hyperlogues.findMany({
      where: and(
        or(
          and(
            lte(hyperlogues.submissionDeadline, now),
            lt(hyperlogues.participantCount, hyperlogues.minParticipants),
            ne(hyperlogues.claimStatus, "COMPLETED")
          ),
          or(
            eq(hyperlogues.status, HyperlogueStatus.CANCELLED),
            eq(hyperlogues.status, HyperlogueStatus.REJECTED),
          )
        ),
        or(
          isNull(hyperlogues.hyperlogueType),
          ne(hyperlogues.hyperlogueType, HyperlogueCategory.FREE)
        ),
        notInArray(hyperlogues.status, [
          HyperlogueStatus.DRAFT,
          HyperlogueStatus.UNPUBLISHED,
        ]),
        ne(hyperlogues.claimStatus, "UNREFUNDABLE")
      ),
      limit: HYPERLOGUES_PER_CALL,
      columns: {
        id: true,
        lastClaimIndex: true,
      },
    });

    const results = [];

    for (const hyperlogue of eligibleHyperlogues) {
      let onchain: Awaited<ReturnType<typeof getOnchainRefundDetails>>;

      try {
        onchain = await getOnchainRefundDetails(hyperlogue.id);
      } catch (error) {
        // Leave it queued; an RPC failure says nothing about the hyperlogue.
        console.error(
          `Could not verify hyperlogue ${hyperlogue.id} on-chain:`,
          error
        );
        results.push({
          hyperlogueId: hyperlogue.id,
          processed: false,
          error: "verification failed",
        });
        continue;
      }

      if (!onchain) {
        await db
          .update(hyperlogues)
          .set({ claimStatus: "UNREFUNDABLE" })
          .where(eq(hyperlogues.id, hyperlogue.id));

        console.warn(
          `Hyperlogue ${hyperlogue.id} has no on-chain record; removed from refund queue`
        );
        results.push({
          hyperlogueId: hyperlogue.id,
          processed: false,
          error: "no on-chain record",
        });
        continue;
      }

      const result = await refundHyperlogue(
        hyperlogue.id,
        onchain.creator,
        onchain.contributionFeePercentage,
        hyperlogue.lastClaimIndex ?? 0,
      );
      results.push({ hyperlogueId: hyperlogue.id, ...result });
    }

    return NextResponse.json(
      { message: "Refund process executed", results },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error in refund process:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
