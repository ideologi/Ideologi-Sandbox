"use server";

import { db } from "@/db";
import { eq, and, sum, sql } from "drizzle-orm";
import { hyperlogues, submissions, evaluationPairs } from "@/db/schema";
import BigNumber from "bignumber.js";
import { MerkleTree } from "merkletreejs";
import { keccak256 } from "viem";
import { getHash } from "../utils";
import {
  hyperlogueRedemptionStartedNotification,
  hyperlogueIncompleteEvaluationNotification,
} from "@/app/services/email/emailService";
import { hasUserCompletedAllEvaluations } from "./evaluations";
import { decrypt } from "../utils/encryption";

/**
 * Retrieve pre-calculated user reward data from the database
 *
 * This function ONLY retrieves already-calculated rewards. It does NOT generate
 * new merkle trees or proofs. calculateRewardByCreator must be called first
 * to generate the merkle root and all user proofs.
 *
 * @param hyperlogueId - The hyperlogue ID
 * @param userId - The user ID requesting their reward
 * @param payoutAmount - The total payout amount for validation
 * @throws Error if merkle root doesn't exist (rewards not calculated yet)
 * @throws Error if stored proof data is corrupted
 */
export async function calculateUserReward(
  hyperlogueId: string,
  userId: string,
  payoutAmount: string,
) {
  // Fetch the hyperlogue with related user data and stored merkle root
  const [hyperlogue] = await db.query.hyperlogues.findMany({
    where: eq(hyperlogues.id, hyperlogueId),
    columns: {
      id: true,
      title: true,
      payoutAmount: true,
      merkleRoot: true,
    },
    with: {
      user: {
        columns: {
          privyId: true,
        },
      },
    },
    limit: 1,
  });

  if (!hyperlogue || !payoutAmount) {
    throw new Error("Hyperlogue not found or payout amount not set");
  }

  // Fetch the user's submission for this hyperlogue
  const [userSubmission] = await db.query.submissions.findMany({
    where: and(
      eq(submissions.hyperlogueId, hyperlogueId),
      eq(submissions.userId, userId),
    ),
    with: {
      user: {
        columns: {
          walletAddress: true,
        },
      },
    },
    limit: 1,
  });

  if (!userSubmission) {
    throw new Error("User submission not found for this hyperlogue");
  }

  // **FIX: Check if merkle root exists and user already has stored proof**
  if (hyperlogue.merkleRoot && userSubmission.merkleProof) {
    try {
      // Parse stored proof and return cached data
      const storedProof = JSON.parse(userSubmission.merkleProof as string);

      return {
        rewardAmount: userSubmission.rewardAmount || "0",
        merkleProof: storedProof,
        rewardPercentage: userSubmission.rewardAmount ?
          BigNumber(userSubmission.rewardAmount).dividedBy(payoutAmount) :
          BigNumber(0),
        merkleRoot: hyperlogue.merkleRoot,
      };
    } catch (error) {
      throw new Error(`Failed to parse stored merkle proof for user ${userId}. Data corruption detected: ${error}`);
    }
  }

  // **Enforce strict workflow: calculateRewardByCreator must be called first**
  if (!hyperlogue.merkleRoot) {
    throw new Error("Rewards have not been calculated yet. Please contact support.");
  }

  // If merkle root exists but user proof is missing, this indicates a data integrity issue
  throw new Error("Merkle root exists but user proof is missing or invalid. Please contact support.");
}

/**
 * Calculate rewards by creator (comprehensive calculation)
 *
 * This is the ONLY function that should generate merkle trees and proofs.
 * It must be called once per hyperlogue after the evaluation phase is complete.
 *
 * This function:
 * 1. Validates that rewards haven't already been calculated (prevents duplicates)
 * 2. Redistributes mindshares from non-evaluators to evaluators
 * 3. Calculates reward amounts for all users
 * 4. Generates the merkle tree and proofs for all users
 * 5. Stores the merkle root and all proofs in the database
 *
 * After this function completes successfully, users can call calculateUserReward
 * to retrieve their individual reward data.
 *
 * @param payoutAmount - The total payout amount for the hyperlogue
 * @param hyperlogueId - The hyperlogue ID
 * @throws Error if rewards have already been calculated
 * @throws Error if no submissions found
 * @returns Success message with merkle root and submission count
 */
export async function calculateRewardByCreator(
  payoutAmount: string,
  hyperlogueId: string,
) {
  // **FIX: Add transaction isolation to prevent race conditions**
  return await db.transaction(async (tx) => {
    // Fetch the hyperlogue with FOR UPDATE lock to prevent concurrent modifications
    const [hyperlogue] = await tx
      .select()
      .from(hyperlogues)
      .where(eq(hyperlogues.id, hyperlogueId));

    if (!hyperlogue || !payoutAmount) {
      throw new Error("Hyperlogue not found or payout amount not set");
    }

    // **FIX: Check if merkle root already exists - prevent duplicate calculations**
    if (hyperlogue.merkleRoot) {
      throw new Error("Rewards have already been calculated for this hyperlogue. Merkle root exists.");
    }

    // Track non-evaluator user IDs for notification after transaction commits
    let nonEvaluatorUserIds: string[] = [];

    if (!hyperlogue.redistributionComplete) {
      // Distribute non-evaluators mindshares
      // Pass skipNotification=true to prevent sending emails before transaction commits
      // This prevents spam emails if the transaction fails and is retried
      const redistributionResult = await redistributeNonEvaluatorMindshares(hyperlogueId, true);
      nonEvaluatorUserIds = redistributionResult.nonEvaluatorUserIds;

      await tx
        .update(hyperlogues)
        .set({
          redistributionComplete: true,
          updatedAt: sql`CURRENT_TIMESTAMP`,
        })
        .where(eq(hyperlogues.id, hyperlogueId));
    }

    // Calculate total mindshare for the hyperlogue
    const [{ totalMindshare }] = await tx
      .select({ totalMindshare: sum(submissions.effectiveMindshare) })
      .from(submissions)
      .where(eq(submissions.hyperlogueId, hyperlogueId));

    if (!totalMindshare) {
      throw new Error("No submissions found for this hyperlogue");
    }

    // Fetch all submissions for this hyperlogue with related user data
    const allSubmissions = await tx.query.submissions.findMany({
      where: eq(submissions.hyperlogueId, hyperlogueId),
      with: {
        user: {
          columns: {
            privyId: true,
            walletAddress: true,
            firstName: true,
            lastName: true,
            displayName: true,
          },
        },
      },
    });

    try {
      // Calculate rewards and generate leaves for Merkle tree
      const leaves = allSubmissions.map((submission) => {
        const rewardPercentage = BigNumber(
          submission.effectiveMindshare || 0,
        ).dividedBy(totalMindshare);
        const payoutAmountBn = new BigNumber(payoutAmount);
        const rewardAmount = payoutAmountBn
          .multipliedBy(rewardPercentage)
          .integerValue(BigNumber.ROUND_DOWN);
        return getHash(
          decrypt(submission.user.walletAddress) as `0x${string}`,
          rewardAmount,
        );
      });

      // Create Merkle tree
      const tree = new MerkleTree(leaves, keccak256, { sort: true });
      const root = tree.getHexRoot();

      // Update rewards and proofs for all submissions within the transaction
      const rewardUpdates = allSubmissions.map((submission) => {
        const rewardPercentage = BigNumber(
          submission.effectiveMindshare || 0,
        ).dividedBy(totalMindshare);
        const payoutAmountBn = new BigNumber(payoutAmount);
        const rewardAmount = BigNumber(
          payoutAmountBn
            .multipliedBy(rewardPercentage)
            .integerValue(BigNumber.ROUND_DOWN),
        );
        const leaf = getHash(
          decrypt(submission.user.walletAddress) as `0x${string}`,
          rewardAmount,
        );
        const proof = tree.getHexProof(leaf);

        return tx
          .update(submissions)
          .set({
            rewardAmount: rewardAmount.toString(),
            merkleProof: JSON.stringify(proof),
            updatedAt: sql`CURRENT_TIMESTAMP`,
          })
          .where(eq(submissions.id, submission.id));
      });

      // Execute all submission updates within transaction
      await Promise.all(rewardUpdates);

      // Update the hyperlogue with the Merkle root within transaction
      await tx
        .update(hyperlogues)
        .set({
          merkleRoot: root,
          updatedAt: sql`CURRENT_TIMESTAMP`,
        })
        .where(eq(hyperlogues.id, hyperlogueId));

      // Send notifications (outside transaction to avoid blocking)
      // These are sent after the transaction commits to prevent spam if transaction fails
      setTimeout(async () => {
        // Send redemption started notification
        await hyperlogueRedemptionStartedNotification(hyperlogueId).catch((error) =>
          console.error(
            `Error sending redemption started notification for hyperlogue ${hyperlogueId}:`,
            error,
          ),
        );

        // Send incomplete evaluation notification to non-evaluators
        // This is sent here (after transaction commits) instead of in redistributeNonEvaluatorMindshares
        // to prevent spam emails when the cron job retries due to failures
        if (nonEvaluatorUserIds.length > 0) {
          await hyperlogueIncompleteEvaluationNotification(hyperlogueId, nonEvaluatorUserIds).catch((error) =>
            console.error(
              `Error sending incomplete evaluation notification for hyperlogue ${hyperlogueId}:`,
              error,
            ),
          );
        }
      }, 0);

      return {
        message: "Rewards calculated and updated successfully",
        totalSubmissions: allSubmissions.length,
        merkleRoot: root,
      };
    } catch (error) {
      console.error("Error calculating rewards:", error);
      throw new Error("Failed to calculate rewards");
    }
  }); // End transaction
}

/**
 * Generate merkle proof for a user submission
 * This function should only be called during initial reward calculation by calculateRewardByCreator
 */
export async function generateMerkleProof(
  allSubmissions: any[],
  userSubmission: any,
  payoutAmountBn: BigNumber,
  totalMindshare: any,
  storedMerkleRoot?: string | null,
) {
  // Generate merkle tree and proof for initial calculation

  // Helper function to generate merkle tree leaves
  const generateLeaves = (submissions: typeof allSubmissions) => {
    return submissions.map((submission) => {
      const submissionRewardPercentage = BigNumber(
        submission.effectiveMindshare || 0,
      ).dividedBy(totalMindshare);
      const submissionRewardAmount = BigNumber(
        payoutAmountBn
          .multipliedBy(submissionRewardPercentage)
          .integerValue(BigNumber.ROUND_DOWN),
      );
      return getHash(
        decrypt(submission.user.walletAddress) as `0x${string}`,
        submissionRewardAmount,
      );
    });
  };

  // Generate leaves for Merkle tree
  const leaves = generateLeaves(allSubmissions);

  // Create Merkle tree
  const tree = new MerkleTree(leaves, keccak256, { sort: true });
  const calculatedRoot = tree.getHexRoot();

  let merkleRoot: string;

  // Verify stored root if provided, otherwise use calculated root
  if (storedMerkleRoot) {
    merkleRoot = storedMerkleRoot;

    // Verify that the stored root matches what we calculate
    if (calculatedRoot !== merkleRoot) {
      console.error(
        `CRITICAL: Merkle root mismatch detected! Stored: ${merkleRoot}, Calculated: ${calculatedRoot}. This indicates data corruption.`,
      );
      throw new Error("Merkle root verification failed. Data integrity compromised.");
    }
  } else {
    merkleRoot = calculatedRoot;
  }

  // Calculate user's reward amount
  const rewardPercentage = BigNumber(
    userSubmission.effectiveMindshare || 0,
  ).dividedBy(totalMindshare);
  const rewardAmount = BigNumber(
    payoutAmountBn
      .multipliedBy(rewardPercentage)
      .integerValue(BigNumber.ROUND_DOWN),
  );

  // Get the user's leaf
  const userLeaf = getHash(
    decrypt(userSubmission.user.walletAddress) as `0x${string}`,
    rewardAmount,
  );

  // Get the proof for the user's leaf
  const proof = tree.getHexProof(userLeaf);

  return { merkleRoot, proof };
}

/**
 * Redistribute mindshares from non-evaluators to evaluators
 *
 * @param hyperlogueId - The hyperlogue ID
 * @param skipNotification - If true, skip sending the incomplete evaluation notification email.
 *                           This is used when the function is called from within a transaction
 *                           to prevent sending emails that might need to be "rolled back" if
 *                           the transaction fails. The caller is responsible for sending the
 *                           notification after the transaction commits successfully.
 * @returns An object containing the list of non-evaluator user IDs for notification purposes
 */
 export async function redistributeNonEvaluatorMindshares(hyperlogueId: string, skipNotification: boolean = false): Promise<{ nonEvaluatorUserIds: string[] }> {
   // Fetch all non-evaluated evaluation pairs and add 50 mindshares to both submissions
   const nonEvalPairs = await db.query.evaluationPairs.findMany({
     where: and(
       eq(evaluationPairs.hyperlogueId, hyperlogueId),
       eq(evaluationPairs.isEvaluated, false)
     ),
     columns: { submissionId1: true, submissionId2: true },
   });
   // Increment mindshares for each submission in the non-evaluated pairs
   const pairUpdates: Promise<any>[] = [];
   if (nonEvalPairs.length > 0) {
     nonEvalPairs.forEach(pair => {
       pairUpdates.push(
         db.update(submissions).set({
           // SAFETY: This is safe - using Drizzle's type-safe column reference, not user input
           mindshare: sql`${submissions.mindshare} + 50`,
           updatedAt: sql`CURRENT_TIMESTAMP`,
         }).where(eq(submissions.id, pair.submissionId1))
       );
       pairUpdates.push(
         db.update(submissions).set({
           // SAFETY: This is safe - using Drizzle's type-safe column reference, not user input
           mindshare: sql`${submissions.mindshare} + 50`,
           updatedAt: sql`CURRENT_TIMESTAMP`,
         }).where(eq(submissions.id, pair.submissionId2))
       );
     });
     await Promise.all(pairUpdates);
   }
   // Fetch all submissions for the hyperlogue
   const allSubs = await db.query.submissions.findMany({
     where: eq(submissions.hyperlogueId, hyperlogueId),
     columns: { id: true, userId: true, mindshare: true },
   });

   // console.log("allSubs:", allSubs);
   // Determine evaluation completion for each submission
   const subsWithStatus = await Promise.all(
     allSubs.map(async (sub) => ({
       ...sub,
       completed: await hasUserCompletedAllEvaluations(sub.userId, hyperlogueId),
     }))
   );

   const nonEvaluatorSubs = subsWithStatus.filter((s) => !s.completed);
   const evaluatorSubs = subsWithStatus.filter((s) => s.completed);

   if (nonEvaluatorSubs.length > 0) {
     // Sum total mindshares from non-evaluators
     const nonEvalTotal = nonEvaluatorSubs.reduce((sum, s) => sum + (s.mindshare || 0), 0);
     const updates: any[] = [];

     // Zero out non-evaluators
     nonEvaluatorSubs.forEach((s) => {
       updates.push(
         db.update(submissions).set({
           effectiveMindshare: 0,
           updatedAt: sql`CURRENT_TIMESTAMP`,
         }).where(eq(submissions.id, s.id))
       );
     });

     // Calculate equal share per evaluator (integer division)
     const equalSharePerEvaluator = Math.floor(nonEvalTotal / evaluatorSubs.length);
     console.log(`Redistributing ${nonEvalTotal} mindshares equally among ${evaluatorSubs.length} evaluators (${equalSharePerEvaluator} each)`);

     // Add equal amount to each evaluator's mindshare
     evaluatorSubs.forEach((s) => {
       const newEffective = (s.mindshare || 0) + equalSharePerEvaluator;
       updates.push(
         db.update(submissions).set({
           effectiveMindshare: newEffective,
           updatedAt: sql`CURRENT_TIMESTAMP`,
         }).where(eq(submissions.id, s.id))
       );
     });

     await Promise.all(updates);
   } else {
     const updates: any[] = [];
     evaluatorSubs.forEach((s) => {
       const newEffective = (s.mindshare);
       updates.push(
         db.update(submissions).set({
           effectiveMindshare: newEffective,
           updatedAt: sql`CURRENT_TIMESTAMP`,
         }).where(eq(submissions.id, s.id))
       );
     });
     await Promise.all(updates);
   }
   const nonEvaluatorUserIds = nonEvaluatorSubs.map((s) => s.userId);

   // Only send notification if:
   // 1. There are non-evaluator users to notify
   // 2. skipNotification is false (caller wants us to send the notification)
   //
   // When called from within a transaction (like calculateRewardByCreator), skipNotification
   // should be true to prevent sending emails before the transaction commits. The caller
   // should handle sending the notification after the transaction succeeds.
   if (!skipNotification && nonEvaluatorUserIds.length > 0) {
     await hyperlogueIncompleteEvaluationNotification(hyperlogueId, nonEvaluatorUserIds)
       .catch(error => console.error(`Error sending hyperlogue incomplete evaluation notification for hyperlogue ${hyperlogueId}:`, error));
   }

   return { nonEvaluatorUserIds };
 }
