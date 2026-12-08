import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { submissions, hyperlogues } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { cookies } from "next/headers";
import { decrypt } from "@/app/lib/session";
import { createTransaction, calculateUserReward } from "@/app/lib/data";
import { publicClient } from "@/app/lib/server/public-client";
import { HyperLogue_ABI, HyperLogue_ADDRESS } from "@/app/lib/contract";
import { getTokens } from "@/app/lib/query/token";
import { parseTokenAmount } from "@/app/lib/utils";
import { withRateLimit } from "@/app/lib/server/rate-limit";

export const POST = withRateLimit(async function POST(request: NextRequest) {
  try {
    const token = (await cookies()).get("privy-token")?.value;
    if (!token) {
      throw new Error("Authentication Error: Failed to get user token.");
    }

    const payload = await decrypt(token);
    if (!payload.sub) {
      throw new Error("Authentication Error: Failed to get user ID.");
    }

    const userId = payload.sub;

    // Parse request body
    const { hyperlogueId, txHash } = await request.json();

    if (!hyperlogueId || !txHash || !userId) {
      return NextResponse.json(
        { success: false, error: "Missing required parameters" },
        { status: 400 }
      );
    }

    const supportedTokens = await getTokens();

    // Get hyperlogue details from contract
    const hlDetailsPromise = publicClient.readContract({
      address: HyperLogue_ADDRESS as `0x${string}`,
      abi: HyperLogue_ABI,
      functionName: "getHyperlogue",
      args: [hyperlogueId],
    });

    // Start fetching submission data in parallel (if needed)
    const submissionCheckPromise = db
      .select()
      .from(submissions)
      .where(
        and(
          eq(submissions.hyperlogueId, hyperlogueId),
          eq(submissions.userId, userId)
        )
      );

    // Await contract data first
    const hlDetails = await hlDetailsPromise;

    if (!hlDetails || Number(hlDetails.payoutAmount || 0) === 0) {
      return NextResponse.json(
        { success: false, error: "Hyperlogue not found or has zero payout amount" },
        { status: 400 }
      );
    }

    // Start reward calculation and submission check in parallel
    const [rewardData, submissionCheck] = await Promise.all([
      // Calculate user reward with the payout amount from hlDetails
      calculateUserReward(
        hyperlogueId,
        userId,
        hlDetails.payoutAmount.toString()
      ),
      // Await the submission check that was started earlier
      submissionCheckPromise
    ]);

    if (!rewardData || !rewardData.rewardAmount) {
      return NextResponse.json(
        { success: false, error: "Failed to calculate reward amount" },
        { status: 400 }
      );
    }

    if (!submissionCheck) {
      return NextResponse.json(
        { success: false, error: "Submission not found" },
        { status: 404 }
      );
    }

    // Check if this is the first claim for this hyperlogue
    const hyperlogueData = await db.query.hyperlogues.findFirst({
      where: eq(hyperlogues.id, hyperlogueId),
      columns: {
        agencyFeeDispersed: true,
      }
    });

    const isFirstClaim = hyperlogueData && !hyperlogueData.agencyFeeDispersed;

    // Update the submission claim status to CLAIMED
    const result = await db
      .update(submissions)
      .set({
        claimStatus: "CLAIMED",
        updatedAt: new Date().toISOString(),
      })
      .where(
        and(
          eq(submissions.hyperlogueId, hyperlogueId),
          eq(submissions.userId, userId)
        )
      )
      .returning();

    const formattedRewardAmount = parseTokenAmount(rewardData.rewardAmount, hlDetails.payoutToken, supportedTokens);

    // Record transaction for the withdrawal using the calculated reward amount
    await createTransaction({
      userId,
      amount: formattedRewardAmount,
      type: "participant_earnings",
      status: "completed",
      hyperlogueId,
      transactionHash: txHash
    });

    // Log the claim transaction
    console.log(`Submission claimed successfully. Transaction hash: ${txHash}`); // not sensitive info

    return NextResponse.json({
      success: true,
      message: "Submission claim status updated successfully",
      submission: result[0],
      rewardAmount: rewardData.rewardAmount,
      formattedRewardAmount: formattedRewardAmount,
      isFirstClaim: isFirstClaim
    });
  } catch (error) {
    console.error("Error updating submission claim status:", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
});
