import { NextRequest, NextResponse } from "next/server";
import { getEvaluationPairById } from "@/app/lib/actions/submission";
import { db } from "@/db";
import { evaluations } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { withRateLimit } from "@/app/lib/server/rate-limit";

/**
 * API endpoint to check if a user has already evaluated a specific pair
 * @param request - The request object containing pairId and userId
 * @returns A JSON response indicating whether the user has already evaluated the pair
 */
export const GET = withRateLimit(async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const pairId = searchParams.get("pairId");
    const userId = searchParams.get("userId");

    if (!pairId) {
      return NextResponse.json(
        { error: "Missing required parameter: pairId" },
        { status: 400 }
      );
    }

    if (!userId) {
      return NextResponse.json(
        { error: "Missing required parameter: userId" },
        { status: 400 }
      );
    }

    const pair = await getEvaluationPairById(pairId);

    if (!pair) {
      return NextResponse.json({ error: "Evaluation pair not found" }, { status: 404 });
    }

    // Check if the user has already evaluated this pair by looking in the evaluations table
    const existingEvaluation = await db.query.evaluations.findFirst({
      where: and(
        eq(evaluations.evaluationPairId, pairId),
        eq(evaluations.userId, userId)
      ),
    });
    
    const hasEvaluated = existingEvaluation !== undefined;

    return NextResponse.json({ hasEvaluated });
  } catch (error) {
    console.error("Error checking evaluation status:", error);
    return NextResponse.json(
      { error: "Failed to check evaluation status" },
      { status: 500 }
    );
  }
});
