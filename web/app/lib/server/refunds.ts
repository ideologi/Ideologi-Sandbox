import { and, eq, inArray } from "drizzle-orm";
import { formatUnits, parseEventLogs, type Log } from "viem";
import { db } from "@/db";
import { hyperlogues, submissions, supportedTokens } from "@/db/schema";
import { HyperLogue_ABI, HyperLogue_ADDRESS } from "@/app/lib/contract";
import { HyperlogueCategory } from "@/app/lib/constants";
import { createTransaction } from "@/app/lib/data";
import { decrypt } from "@/app/lib/utils/encryption";

const INITIATOR_REFUND = "initiator_refund";
const PARTICIPANT_REFUND = "participant_refund";

const PERCENTAGE_BASE = 10_000n;

type RefundHyperlogue = NonNullable<Awaited<ReturnType<typeof loadRefundHyperlogue>>>;

export interface RefundDecimals {
  creator: number;
  participant: number;
}

export interface RefundRecordResult {
  refunded: number;
}

async function loadRefundHyperlogue(hyperlogueId: string) {
  return db.query.hyperlogues.findFirst({
    where: eq(hyperlogues.id, hyperlogueId),
    with: {
      user: { columns: { privyId: true, walletAddress: true } },
      submissions: {
        with: { user: { columns: { privyId: true, walletAddress: true } } },
      },
    },
  });
}

async function findTokenDecimals(address: string | null): Promise<number | null> {
  if (!address) {
    return null;
  }
  const rows = await db
    .select({ address: supportedTokens.address, decimals: supportedTokens.decimals })
    .from(supportedTokens);
  const match = rows.find((row) => row.address.toLowerCase() === address.toLowerCase());
  return match?.decimals ?? null;
}

/**
 * Decimals for the currency each side is refunded in. Crowdfunded hyperlogues refund
 * everyone in the prize currency; token exchange refunds the creator in the payout
 * token and participants in the participation token.
 */
export async function resolveRefundDecimals(hyperlogue: {
  hyperlogueType: string | null;
  payoutToken: string | null;
  payoutTokenDecimals: number | null;
  participationToken: string | null;
  participationTokenDecimals: number | null;
  initiatorToken: string | null;
  initiatorTokenDecimals: number | null;
}): Promise<RefundDecimals> {
  const isTokenExchange = hyperlogue.hyperlogueType === HyperlogueCategory.TOKEN_EXCHANGE;

  const creator = isTokenExchange
    ? hyperlogue.initiatorTokenDecimals ??
      hyperlogue.payoutTokenDecimals ??
      (await findTokenDecimals(hyperlogue.initiatorToken ?? hyperlogue.payoutToken))
    : hyperlogue.payoutTokenDecimals ?? (await findTokenDecimals(hyperlogue.payoutToken));

  const participant = isTokenExchange
    ? hyperlogue.participationTokenDecimals ?? (await findTokenDecimals(hyperlogue.participationToken))
    : creator;

  if (creator === null || participant === null) {
    throw new Error("Refund currency could not be determined");
  }

  return { creator, participant };
}

/**
 * A refund returns everything sent, contribution fee included. This separates the fee
 * with the same formula the contract used when the amount was paid in.
 */
function splitRefundAmount(total: bigint, contributionFeePercentage: number) {
  const percentage = BigInt(contributionFeePercentage);
  const contributionFee = (total * percentage) / (PERCENTAGE_BASE + percentage);
  return { contribution: total - contributionFee, contributionFee };
}

function buildWalletMap(hyperlogue: RefundHyperlogue) {
  const walletToUser = new Map<string, string>();
  for (const submission of hyperlogue.submissions) {
    if (!submission.user.walletAddress) continue;
    const wallet = decrypt(submission.user.walletAddress);
    if (wallet) {
      walletToUser.set(wallet.toLowerCase(), submission.user.privyId);
    }
  }
  return walletToUser;
}

/**
 * Records RefundedHyperlogue events from a confirmed transaction. Each refund is
 * saved as a completed transaction and refunded participants are marked done.
 */
export async function recordRefundEvents(
  hyperlogueId: string,
  creatorAddress: string,
  contributionFeePercentage: number,
  txHash: string,
  logs: Log[],
): Promise<RefundRecordResult> {
  const hyperlogue = await loadRefundHyperlogue(hyperlogueId);
  if (!hyperlogue) {
    throw new Error(`Hyperlogue not found: ${hyperlogueId}`);
  }

  const decimals = await resolveRefundDecimals(hyperlogue);
  const walletToUser = buildWalletMap(hyperlogue);

  const events = parseEventLogs({
    abi: HyperLogue_ABI,
    eventName: "RefundedHyperlogue",
    logs: logs.filter((log) => log.address.toLowerCase() === HyperLogue_ADDRESS.toLowerCase()),
  });

  const result: RefundRecordResult = { refunded: 0 };
  const refundedParticipants: string[] = [];

  for (const event of events) {
    const recipient = event.args.participant;
    const isCreator = recipient.toLowerCase() === creatorAddress.toLowerCase();
    const userId = isCreator ? hyperlogue.userId : walletToUser.get(recipient.toLowerCase());

    if (!userId) {
      console.error(`Refund recipient ${recipient} for hyperlogue ${hyperlogueId} has no matching user`);
      continue;
    }

    const refundDecimals = isCreator ? decimals.creator : decimals.participant;
    const { contribution, contributionFee } = splitRefundAmount(event.args.amount, contributionFeePercentage);
    await createTransaction({
      userId,
      amount: formatUnits(contribution, refundDecimals),
      contributionFee: formatUnits(contributionFee, refundDecimals),
      type: isCreator ? INITIATOR_REFUND : PARTICIPANT_REFUND,
      status: "completed",
      hyperlogueId,
      transactionHash: txHash,
    });

    result.refunded++;
    if (!isCreator) {
      refundedParticipants.push(userId);
    }
  }

  if (refundedParticipants.length > 0) {
    await db
      .update(submissions)
      .set({ claimStatus: "CLAIMED" })
      .where(
        and(
          eq(submissions.hyperlogueId, hyperlogueId),
          inArray(submissions.userId, refundedParticipants),
        ),
      );
  }

  return result;
}
