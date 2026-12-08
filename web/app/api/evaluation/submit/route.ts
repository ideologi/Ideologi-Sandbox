import { NextRequest, NextResponse } from "next/server";
import { submitEvaluation } from "@/app/lib/actions/submission";
import { fetchUser } from "@/app/lib/data";
import { withRateLimit } from "@/app/lib/server/rate-limit";

/**
 * API endpoint to submit an evaluation for a pair of submissions
 * @param request - The request object containing evaluation data
 * @returns A JSON response indicating success or failure
 */
export const POST = withRateLimit(async function POST(request: NextRequest) {
  try {
    const user = await fetchUser();

    if (!user || !user.privyId) {
      return NextResponse.json(
        { success: false, error: "User not found" },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { pairId, submissionId1, mindShare1, submissionId2, mindShare2 } = body;

    // Validate required parameters
    if (!pairId || !submissionId1 || mindShare1 === undefined || !submissionId2 || mindShare2 === undefined) {
      return NextResponse.json(
        { success: false, error: "Missing required parameters" },
        { status: 400 }
      );
    }

    // Call the server action to submit the evaluation
    const result = await submitEvaluation({
      pairId,
      submissionId1,
      mindShare1,
      submissionId2,
      mindShare2,
    });

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.error },
        { status: 400 }
      );
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error("Error submitting evaluation:", error);
    return NextResponse.json(
      { 
        success: false, 
        error: error instanceof Error ? error.message : "Failed to submit evaluation" 
      },
      { status: 500 }
    );
  }
});
