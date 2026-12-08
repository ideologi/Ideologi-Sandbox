import { NextResponse } from "next/server";
import { and, eq, lte, gt, sql, gte, ne } from "drizzle-orm";
import { db } from "@/db";
import { hyperlogues, submissions, evaluationPairs } from "@/db/schema";
import { env } from "@/env";

// Timeout configuration
const PER_HYPERLOGUE_TIMEOUT_MS = 30000; // 30 seconds per hyperlogue
const TOTAL_JOB_TIMEOUT_MS = 90000; // 90 seconds for entire job

// Timeout helper function
function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  timeoutMessage: string
): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(timeoutMessage)), timeoutMs)
    ),
  ]);
}

const BATCH_SIZE = 50;
const DEFAULT_TARGET_MATCHES = 7;

interface HyperloqueToPair {
  id: string;
  title: string;
}

interface EvaluationPair {
  id: string;
  submissionId1: string;
  submissionId2: string;
  evaluatorId: string;
  isEvaluated: boolean;
}

interface Participant {
  id: string;
  name?: string;
  email?: string;
}

interface Submission {
  id: string;
  userId: string;
  title?: string;
  content?: string;
}

interface MatchEvaluation {
  participantId: string;
  submission1: string;
  score1: number;
  submission2: string;
  score2: number;
}

interface PairKey {
  sub1: string;
  sub2: string;
}

interface MatchAssignment {
  [participantId: string]: PairKey;
}

interface DeterministicAssignment {
  round: number;
  participantId: string;
  submission1Index: number;
  submission2Index: number;
}

async function getHyperloquesToPair(): Promise<HyperloqueToPair[]> {
  const now = new Date().toUTCString();

  console.log(`[Pair Cron] Looking for hyperlogues to pair at ${now}`);

  const hyperloguesResult = await db
    .select({
      id: hyperlogues.id,
      title: hyperlogues.title,
    })
    .from(hyperlogues)
    .where(
      and(
        lte(hyperlogues.submissionDeadline, now),
        // gt(
        //   sql`${hyperlogues.evaluationStartDate} + make_interval(days => ${hyperlogues.evaluationPhaseLength})`,
        //   now
        // ),
        eq(hyperlogues.pairingComplete, false),
        gte(hyperlogues.participantCount, hyperlogues.minParticipants),
        ne(hyperlogues.status, "draft")
      )
    )
    .limit(BATCH_SIZE);

  console.log(`[Pair Cron] Found ${hyperloguesResult.length} hyperlogues eligible for pairing:`,
    hyperloguesResult.map((h: { id: string; title: string }) => ({ id: h.id, title: h.title })));

  return hyperloguesResult;
}

async function createPairsForHyperlogue(
  hyperlogueId: string
): Promise<{ success: boolean; error?: string }> {
  console.log(`[Pair Cron] Starting pairing process for hyperlogue ${hyperlogueId}`);
  try {
    return await db.transaction(async (tx) => {
      // Get the hyperlogue to retrieve settings
      // Lock the row so two runs can't pair the same hyperlogue
      const hyperlogueData = await tx
        .select({
          userId: hyperlogues.userId,
          matchesToEvaluate: hyperlogues.matchesToEvaluate,
          pairingComplete: hyperlogues.pairingComplete,
        })
        .from(hyperlogues)
        .where(eq(hyperlogues.id, hyperlogueId))
        .limit(1)
        .for("update");

      if (!hyperlogueData.length) {
        console.log(`[Pair Cron] Hyperlogue ${hyperlogueId} not found.`);
        return {
          success: false,
          error: `Hyperlogue ${hyperlogueId} not found`,
        };
      }

      if (hyperlogueData[0].pairingComplete) {
        console.log(`[Pair Cron] Hyperlogue ${hyperlogueId} is already paired.`);
        return { success: true };
      }

      const creatorId = hyperlogueData[0].userId;
      const matchesToEvaluate = hyperlogueData[0].matchesToEvaluate || DEFAULT_TARGET_MATCHES;
      console.log(`[Pair Cron] Hyperlogue ${hyperlogueId} created by user ${creatorId}`);
      console.log(`[Pair Cron] Hyperlogue ${hyperlogueId} has matchesToEvaluate set to ${matchesToEvaluate}`);

      // Get all submissions for this hyperlogue
      const allSubmissions = await tx
        .select({
          id: submissions.id,
          userId: submissions.userId,
        })
        .from(submissions)
        .where(eq(submissions.hyperlogueId, hyperlogueId));

      console.log(
        `[Pair Cron] Found ${allSubmissions.length} submissions for hyperlogue ${hyperlogueId}:`,
        JSON.stringify(allSubmissions, null, 2)
      );

      if (allSubmissions.length < 2) {
        console.log(`[Pair Cron] Not enough submissions for hyperlogue ${hyperlogueId}. Minimum 2 required.`);
        return {
          success: false,
          error: `Not enough submissions for hyperlogue ${hyperlogueId}`,
        };
      }

      // Clear any existing pairs to start fresh
      await tx
        .delete(evaluationPairs)
        .where(eq(evaluationPairs.hyperlogueId, hyperlogueId));

      await createOptimizedDeterministicPairs(tx, hyperlogueId, allSubmissions, matchesToEvaluate);

      // Mark hyperlogue as paired
      await tx
        .update(hyperlogues)
        .set({ pairingComplete: true })
        .where(eq(hyperlogues.id, hyperlogueId));

      console.log(`[Pair Cron] Pairing complete for hyperlogue ${hyperlogueId}`);

      return { success: true };
    });
  } catch (error) {
    console.error(
      `[Pair Cron] Error in createPairsForHyperlogue for ${hyperlogueId}:`,
      error
    );
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

// Helper function to create a consistent pair key (smaller ID first)
function createPairKey(sub1: string, sub2: string): string {
  return sub1 < sub2 ? `${sub1}:${sub2}` : `${sub2}:${sub1}`;
}

// DETERMINISTIC PAIRING FORMULA IMPLEMENTATION
// Formula: IF (mod(r,2)=0) THEN i = mod(k+div(m,4)-div(r+1,2),m) ELSE i = mod(k+div(3*m,4)-div(r+1,2),m)
//          j = mod(i+r+1,m)
function generateDeterministicAssignments(
  participants: Participant[],
  submissions: Submission[],
  targetRounds: number
): DeterministicAssignment[] {
  const m = submissions.length;
  const assignments: DeterministicAssignment[] = [];

  console.log(`[Pair Cron] Generating deterministic assignments using mathematical formula`);
  console.log(`[Pair Cron] Parameters: ${m} submissions, ${participants.length} participants, ${targetRounds} rounds`);

  // Create participant to submission index mapping
  const participantToSubmissionIndex = new Map<string, number>();
  participants.forEach(participant => {
    const submissionIndex = submissions.findIndex(sub => sub.userId === participant.id);
    if (submissionIndex !== -1) {
      participantToSubmissionIndex.set(participant.id, submissionIndex);
    }
  });

  for (let r = 0; r < targetRounds; r++) {
    for (let k = 0; k < participants.length; k++) {
      const participant = participants[k];

      // Apply mathematical formula
      let i: number;
      if (r % 2 === 0) {
        // Even rounds: i = mod(k + div(m,4) - div(r+1,2), m)
        i = (k + Math.floor(m / 4) - Math.floor((r + 1) / 2)) % m;
      } else {
        // Odd rounds: i = mod(k + div(3*m,4) - div(r+1,2), m)
        i = (k + Math.floor(3 * m / 4) - Math.floor((r + 1) / 2)) % m;
      }

      // Ensure i is positive (handle negative modulo)
      while (i < 0) i += m;

      // Calculate j using the formula
      const j = (i + r + 1) % m;

      // Skip self-evaluation
      const participantSubmissionIndex = participantToSubmissionIndex.get(participant.id);
      if (participantSubmissionIndex === i || participantSubmissionIndex === j) {
        continue;
      }

      assignments.push({
        round: r,
        participantId: participant.id,
        submission1Index: i,
        submission2Index: j
      });
    }
  }

  console.log(`[Pair Cron] Generated ${assignments.length} deterministic assignments across ${targetRounds} rounds`);
  return assignments;
}

// STRICT VALIDATION: All 4 rules with no relaxation
// Rule 1: Each submission evaluated exactly 2 times per match
// Rule 2: No self-evaluation
// Rule 3: No repeat evaluations across matches
// Rule 4: All pairs unique across entire process
function isValidAssignment(
  assignment: MatchAssignment,
  participants: Participant[],
  submissions: Submission[],
  participantHistory: Map<string, Set<string>>,
  globalUsedPairs: Set<string>
): boolean {
  const matchUsedPairs = new Set<string>();
  const evaluationCounts = new Map<string, number>();

  // Initialize evaluation counts
  submissions.forEach(sub => {
    evaluationCounts.set(sub.id, 0);
  });

  for (const [userId, pair] of Object.entries(assignment)) {
    const { sub1, sub2 } = pair;

    // Rule 2: No self-evaluation
    const userSubmission = submissions.find(s => s.userId === userId)?.id;
    if (sub1 === userSubmission || sub2 === userSubmission) {
      return false;
    }

    // Rule 3: No repeat evaluations across matches
    if (participantHistory.get(userId)?.has(sub1) || participantHistory.get(userId)?.has(sub2)) {
      return false;
    }

    // Rule 1: Each submission evaluated max 2 times per match
    evaluationCounts.set(sub1, (evaluationCounts.get(sub1) || 0) + 1);
    evaluationCounts.set(sub2, (evaluationCounts.get(sub2) || 0) + 1);
    if ((evaluationCounts.get(sub1) || 0) > 2 || (evaluationCounts.get(sub2) || 0) > 2) {
      return false;
    }

    // Rule 4: No duplicate pairs
    const pairKey = createPairKey(sub1, sub2);
    if (matchUsedPairs.has(pairKey) || globalUsedPairs.has(pairKey)) {
      return false;
    }
    matchUsedPairs.add(pairKey);
  }

  // STRICT: Each submission must be evaluated exactly 2 times (not less)
  for (const count of evaluationCounts.values()) {
    if (count !== 2) {
      return false;
    }
  }

  return true;
}

// Convert deterministic assignments to match assignments while enforcing all rules
function convertToMatchAssignments(
  deterministicAssignments: DeterministicAssignment[],
  participants: Participant[],
  submissions: Submission[]
): MatchAssignment[] {
  const participantHistory = new Map<string, Set<string>>();
  const globalUsedPairs = new Set<string>();
  const results: MatchAssignment[] = [];

  // Initialize participant history
  participants.forEach(p => {
    participantHistory.set(p.id, new Set<string>());
  });

  // Group assignments by round
  const roundGroups = new Map<number, DeterministicAssignment[]>();
  deterministicAssignments.forEach(assignment => {
    if (!roundGroups.has(assignment.round)) {
      roundGroups.set(assignment.round, []);
    }
    roundGroups.get(assignment.round)!.push(assignment);
  });

  // Process each round
  for (const [round, roundAssignments] of roundGroups) {
    const matchAssignment: MatchAssignment = {};

    for (const assignment of roundAssignments) {
      const sub1 = submissions[assignment.submission1Index]?.id;
      const sub2 = submissions[assignment.submission2Index]?.id;

      if (!sub1 || !sub2) {
        continue;
      }

      // Check all constraints
      const userHistory = participantHistory.get(assignment.participantId);
      if (userHistory?.has(sub1) || userHistory?.has(sub2)) {
        continue;
      }

      const pairKey = createPairKey(sub1, sub2);
      if (globalUsedPairs.has(pairKey)) {
        continue;
      }

      // Add to match assignment
      matchAssignment[assignment.participantId] = { sub1, sub2 };
    }

    // Validate the complete match
    if (isValidAssignment(matchAssignment, participants, submissions, participantHistory, globalUsedPairs)) {
      results.push(matchAssignment);

      // Update tracking
      for (const [participantId, pair] of Object.entries(matchAssignment)) {
        const pairKey = createPairKey(pair.sub1, pair.sub2);
        globalUsedPairs.add(pairKey);
        participantHistory.get(participantId)?.add(pair.sub1);
        participantHistory.get(participantId)?.add(pair.sub2);
      }

      console.log(`[Pair Cron] Round ${round}: ✅ Valid match with ${Object.keys(matchAssignment).length} assignments`);
    } else {
      console.log(`[Pair Cron] Round ${round}: ❌ Invalid match - violates strict rules`);
    }
  }

  return results;
}

// Main optimized solver using deterministic formula
function solveWithOptimizedDeterministic(
  participants: Participant[],
  submissions: Submission[],
  targetMatches: number = DEFAULT_TARGET_MATCHES
): MatchAssignment[] | null {
  console.log(`[Pair Cron] 🎯 DETERMINISTIC FORMULA OPTIMIZATION: ${participants.length} participants, ${targetMatches} matches`);
  // console.log(`[Pair Cron] 📋 STRICT RULE SET:`);
  // console.log(`[Pair Cron]   ✅ Each submission evaluated EXACTLY 2 times per match`);
  // console.log(`[Pair Cron]   ✅ No self-evaluation`);
  // console.log(`[Pair Cron]   ✅ No repeat evaluations across matches (participant history)`);
  // console.log(`[Pair Cron]   ✅ All pairs unique across entire process`);
  // console.log(`[Pair Cron]   🧮 Using deterministic pairing formula`);

  // Generate deterministic assignments
  const deterministicAssignments = generateDeterministicAssignments(
    participants,
    submissions,
    targetMatches
  );

  if (deterministicAssignments.length === 0) {
    console.log(`[Pair Cron] ❌ No deterministic assignments generated`);
    return null;
  }

  // Convert to match assignments with strict validation
  const solution = convertToMatchAssignments(
    deterministicAssignments,
    participants,
    submissions
  );

  if (solution.length > 0) {
    console.log(`[Pair Cron] ✅ Generated ${solution.length} valid matches using deterministic formula`);
    return solution;
  }

  console.log(`[Pair Cron] ❌ No valid matches found with deterministic formula`);
  return null;
}

// Validate that solution meets all strict rules
function validateStrictSolution(
  solution: MatchAssignment[],
  participants: Participant[],
  submissions: Submission[]
): {
  isValid: boolean;
  violations: string[];
  summary: {
    successfulMatches: number;
    totalPairsUsed: number;
    totalEvaluations: number;
    efficiency: number;
  };
} {
  const violations: string[] = [];
  const globalSubmissionCounts = new Map<string, number>();
  const allPairs = new Set<string>();

  // Initialize submission counts
  submissions.forEach(sub => {
    globalSubmissionCounts.set(sub.id, 0);
  });

  console.log(`[Pair Cron Validation] 📊 STRICT VALIDATION RESULTS:`);

  for (let matchIdx = 0; matchIdx < solution.length; matchIdx++) {
    const matchAssignment = solution[matchIdx];
    const matchSubmissionCounts = new Map<string, number>();
    const matchPairs = new Set<string>();

    // Initialize match-level counts
    submissions.forEach(sub => {
      matchSubmissionCounts.set(sub.id, 0);
    });

    console.log(`[Pair Cron Validation] --- Match ${matchIdx + 1} ---`);
    console.log(`[Pair Cron Validation]   Assignments for ${Object.keys(matchAssignment).length} participants`);

    // Validate this match
    for (const [participantId, pair] of Object.entries(matchAssignment)) {
      const pairKey = createPairKey(pair.sub1, pair.sub2);

      // Check for duplicate pairs
      if (allPairs.has(pairKey)) {
        violations.push(`Match ${matchIdx + 1}: Duplicate pair ${pairKey}`);
      }

      allPairs.add(pairKey);
      matchPairs.add(pairKey);

      // Update counts
      globalSubmissionCounts.set(pair.sub1, (globalSubmissionCounts.get(pair.sub1) || 0) + 1);
      globalSubmissionCounts.set(pair.sub2, (globalSubmissionCounts.get(pair.sub2) || 0) + 1);
      matchSubmissionCounts.set(pair.sub1, (matchSubmissionCounts.get(pair.sub1) || 0) + 1);
      matchSubmissionCounts.set(pair.sub2, (matchSubmissionCounts.get(pair.sub2) || 0) + 1);
    }

    // Validate match-level strict rules
    let matchViolations = 0;
    for (const [subId, count] of matchSubmissionCounts) {
      if (count !== 2) {
        matchViolations++;
        violations.push(`Match ${matchIdx + 1}: Submission ${subId} evaluated ${count} times (expected 2)`);
      }
    }

    if (matchViolations === 0) {
      console.log(`[Pair Cron Validation]   ✅ Match ${matchIdx + 1}: Perfect strict compliance (all ${submissions.length} submissions: 2 evals each)`);
    } else {
      console.log(`[Pair Cron Validation]   ❌ Match ${matchIdx + 1}: ${matchViolations} rule violations`);
    }
  }

  const totalEvaluations = Array.from(globalSubmissionCounts.values()).reduce((sum, count) => sum + count, 0);
  const totalPossiblePairs = (submissions.length * (submissions.length - 1)) / 2;
  const efficiency = (allPairs.size / totalPossiblePairs) * 100;

  console.log(`[Pair Cron Validation] 📈 GLOBAL SUMMARY:`);
  console.log(`[Pair Cron Validation]   Total evaluations: ${totalEvaluations}`);
  console.log(`[Pair Cron Validation]   Total matches: ${solution.length}`);
  console.log(`[Pair Cron Validation]   Unique pairs used: ${allPairs.size}`);
  console.log(`[Pair Cron Validation]   Pair efficiency: ${allPairs.size}/${totalPossiblePairs} = ${efficiency.toFixed(1)}%`);

  if (violations.length === 0) {
    console.log(`[Pair Cron Validation]   ✅ All strict rules validated successfully`);
  } else {
    console.log(`[Pair Cron Validation]   ❌ ${violations.length} rule violations found`);
  }

  return {
    isValid: violations.length === 0,
    violations,
    summary: {
      successfulMatches: solution.length,
      totalPairsUsed: allPairs.size,
      totalEvaluations,
      efficiency
    }
  };
}

/**
 * Creates best-effort pairs when the optimal algorithm fails.
 * Ensures users don't evaluate their own submissions and don't get duplicate submissions.
 */
async function createOptimizedDeterministicPairs(
  tx: any,
  hyperlogueId: string,
  submissions: { id: string; userId: string }[],
  requestedMatches: number
): Promise<number> {
  console.log(`[Pair Cron] Starting deterministic pairing for hyperlogue ${hyperlogueId}`);

  // Convert to required format
  const participants: Participant[] = submissions.map(sub => ({ id: sub.userId }));
  const submissionData: Submission[] = submissions.map(sub => ({ id: sub.id, userId: sub.userId }));

  // Generate assignments using optimized deterministic approach
  const solution = solveWithOptimizedDeterministic(participants, submissionData, requestedMatches);

  if (!solution) {
    console.log(`[Pair Cron] No solution found for hyperlogue ${hyperlogueId}`);
    return 0;
  }

  // Validate solution
  const validation = validateStrictSolution(solution, participants, submissionData);
  if (!validation.isValid) {
    console.log(`[Pair Cron] Solution validation failed for hyperlogue ${hyperlogueId}`);
    validation.violations.forEach(violation => console.log(`[Pair Cron]   ${violation}`));
    return 0;
  }

  // Create evaluation pairs in database
  let totalPairsCreated = 0;

  for (let matchIdx = 0; matchIdx < solution.length; matchIdx++) {
    const matchAssignment = solution[matchIdx];

    for (const [participantId, pair] of Object.entries(matchAssignment)) {
      await tx.insert(evaluationPairs).values({
        hyperlogueId: hyperlogueId,
        submissionId1: pair.sub1,
        submissionId2: pair.sub2,
        evaluatorId: participantId,
        // evaluatedBy field removed - evaluation data now stored in evaluations table
        iterationNumber: matchIdx
      });
      totalPairsCreated++;
    }
  }

  console.log(`[Pair Cron] ✅ Created ${totalPairsCreated} evaluation pairs across ${solution.length} matches`);
  console.log(`[Pair Cron] ✅ Efficiency: ${validation.summary.efficiency.toFixed(1)}%`);

  return solution.length;
}

export async function POST(request: Request) {
  console.log(`[Pair Cron] Pairing job started at ${new Date().toISOString()}`);
  try {
    const authHeader = request.headers.get("Authorization");
    if (authHeader !== `Bearer ${env.CRON_SECRET}`) {
      console.log(`[Pair Cron] Unauthorized access attempt`);
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const hyperloquesToPair = await getHyperloquesToPair();

    if (!hyperloquesToPair.length) {
      console.log(`[Pair Cron] No hyperlogues to process at this time`);
      return NextResponse.json({
        message: "No hyperlogues to process",
      });
    }

    console.log(`[Pair Cron] Processing ${hyperloquesToPair.length} hyperlogues for pairing`);

    const processingPromise = Promise.all(
      hyperloquesToPair.map(async (hyperlogue: { id: string; title: string }) => {
        try {
          console.log(`[Pair Cron] Processing hyperlogue: ${hyperlogue.id} - ${hyperlogue.title}`);
          const result = await withTimeout(
            createPairsForHyperlogue(hyperlogue.id),
            PER_HYPERLOGUE_TIMEOUT_MS,
            `Timeout after ${PER_HYPERLOGUE_TIMEOUT_MS}ms`
          );
          if (result.success) {
            console.log(`[Pair Cron] Successfully paired hyperlogue: ${hyperlogue.id}`);
            return { id: hyperlogue.id, title: hyperlogue.title, status: "paired" };
          } else {
            console.log(`[Pair Cron] Failed to pair hyperlogue: ${hyperlogue.id}. Error: ${result.error}`);
            return { id: hyperlogue.id, title: hyperlogue.title, status: "failed", error: result.error };
          }
        } catch (error) {
          console.error(`[Pair Cron] Error pairing hyperlogue ${hyperlogue.id}:`, error);
          return {
            id: hyperlogue.id,
            title: hyperlogue.title,
            status: "error",
            error: error instanceof Error ? error.message : String(error),
          };
        }
      })
    );

    const results = await withTimeout(
      processingPromise,
      TOTAL_JOB_TIMEOUT_MS,
      `Total job timeout after ${TOTAL_JOB_TIMEOUT_MS}ms`
    );

    console.log(`[Pair Cron] Pairing job completed at ${new Date().toISOString()}`);
    return NextResponse.json({
      status: "complete",
      processed: results.length,
      results,
    });
  } catch (error) {
    console.error(`[Pair Cron] Fatal error:`, error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}
