import { NextResponse } from "next/server";
import { db } from "@/db";
import { hyperlogues, submissions, evaluationPairs } from "@/db/schema";
import { HyperlogueStatus } from "@/app/lib/types/hyperlogue";
import { and, eq, inArray } from "drizzle-orm";
import { env } from "@/env";

export async function POST(request: Request) {
  try {

    const authHeader = request.headers.get("Authorization");
    if (authHeader !== `Bearer ${env.CRON_SECRET}`) {
      console.log(`[Pair Cron] Unauthorized access attempt`);
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.log("Starting mindshare redistribution job");

    // Get all hyperlogues that are in EVALUATION_COMPLETE or COMPLETED status with positive payout_root_posted
    const eligibleHyperlogues = await db
      .select()
      .from(hyperlogues)
      .where(
        and(
          inArray(hyperlogues.status, [
            HyperlogueStatus.EVALUATION_COMPLETE,
            HyperlogueStatus.COMPLETED,
          ]),
          eq(hyperlogues.isPayoutRootPosted, true)
        )
      );

    console.log(`Found ${eligibleHyperlogues.length} eligible hyperlogues for mindshare redistribution`);

    let redistributionsCount = 0;
    const redistributionPromises = eligibleHyperlogues.map(async (hyperlogue) => {
      // 1. Get all participants with submissions for this hyperlogue
      const allSubmissions = await db
        .select()
        .from(submissions)
        .where(eq(submissions.hyperlogueId, hyperlogue.id));

      if (allSubmissions.length === 0) {
        console.log(`No submissions found for hyperlogue ${hyperlogue.id}`);
        return;
      }

      // Get all participants IDs for this hyperlogue
      const participantIds = allSubmissions.map(sub => sub.userId);

      // 2. Get all evaluation pairs for this hyperlogue
      const allPairs = await db
        .select()
        .from(evaluationPairs)
        .where(eq(evaluationPairs.hyperlogueId, hyperlogue.id));

      // 3. Find participants who failed to evaluate assigned pairs
      const nonCompletingEvaluators = new Set<string>();

      for (const pair of allPairs) {
        // Skip pairs without assigned evaluators
        if (!pair.evaluatorId) continue;

        // If the pair is not evaluated and the evaluator is a participant
        if (!pair.isEvaluated && participantIds.includes(pair.evaluatorId)) {
          nonCompletingEvaluators.add(pair.evaluatorId);
        }
      }

      // If all evaluators completed their evaluations, no redistribution needed
      if (nonCompletingEvaluators.size === 0) {
        console.log(`All participants completed evaluations for hyperlogue ${hyperlogue.id}`);

        // Set effectiveMindshare to mindshare for all submissions if it hasn't been set yet
        const updatePromises = allSubmissions
          .filter(sub => sub.effectiveMindshare === null || sub.effectiveMindshare === undefined)
          .map(sub => {
            return db
              .update(submissions)
              .set({ effectiveMindshare: sub.mindshare })
              .where(eq(submissions.id, sub.id));
          });

        await Promise.all(updatePromises);
        return;
      }

      console.log(`Found ${nonCompletingEvaluators.size} participants who didn't complete evaluations for hyperlogue ${hyperlogue.id}`);

      // 4. Calculate total mindshare to redistribute
      let totalMindshareToRedistribute = 0;
      const nonCompletingSubmissions = allSubmissions.filter(sub =>
        nonCompletingEvaluators.has(sub.userId)
      );

      for (const sub of nonCompletingSubmissions) {
        totalMindshareToRedistribute += sub.mindshare || 0;
      }

      // 5. Calculate number of participants who will receive redistributed mindshare
      const completingSubmissions = allSubmissions.filter(sub =>
        !nonCompletingEvaluators.has(sub.userId)
      );

      if (completingSubmissions.length === 0) {
        console.log(`No completing participants found for hyperlogue ${hyperlogue.id}`);
        return;
      }

      // 6. Calculate amount to add to each completing participant's mindshare
      const redistributionPerParticipant = Math.floor(totalMindshareToRedistribute / completingSubmissions.length);

      console.log(`Redistributing ${totalMindshareToRedistribute} mindshare points from ${nonCompletingEvaluators.size} participants to ${completingSubmissions.length} participants (${redistributionPerParticipant} each)`);

      // 7. Update effective mindshare for all participants
      const updatePromises = allSubmissions.map(sub => {
        let effectiveMindshare = 0;

        if (nonCompletingEvaluators.has(sub.userId)) {
          // Non-completing participants get 0 effective mindshare
          effectiveMindshare = 0;
        } else {
          // Completing participants get their original mindshare plus the redistributed amount
          effectiveMindshare = (sub.mindshare || 0) + redistributionPerParticipant;
        }

        return db
          .update(submissions)
          .set({ effectiveMindshare })
          .where(eq(submissions.id, sub.id));
      });

      await Promise.all(updatePromises);
      redistributionsCount += nonCompletingEvaluators.size;
    });

    await Promise.all(redistributionPromises);

    console.log(`Mindshare redistribution completed. Processed ${redistributionsCount} redistributions.`);
    return NextResponse.json({
      success: true,
      redistributionsCount
    });
  } catch (error) {
    console.error("Error redistributing mindshares:", error);
    return NextResponse.json(
      { error: "Failed to redistribute mindshares" },
      { status: 500 }
    );
  }
}
