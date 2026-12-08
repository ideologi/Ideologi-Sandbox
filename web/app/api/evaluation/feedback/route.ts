import { NextRequest, NextResponse } from "next/server";
import { submitFeedback } from "@/app/lib/actions/submission";
import { fetchUser } from "@/app/lib/data";
import { withRateLimit } from "@/app/lib/server/rate-limit";

/**
 * API endpoint to submit feedback for a pair of submissions
 * @param request - The request object containing feedback data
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
    const { submissionId1, submissionId2, message } = body;

    // Validate required parameters
    if (!submissionId1 || !submissionId2) {
      return NextResponse.json(
        { success: false, error: "Missing required parameters" },
        { status: 400 }
      );
    }

    // Call the server action to submit the feedback
    const result = await submitFeedback({
      submissionId1,
      submissionId2,
      message,
    });

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.error },
        { status: 400 }
      );
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error("Error submitting feedback:", error);
    return NextResponse.json(
      { 
        success: false, 
        error: error instanceof Error ? error.message : "Failed to submit feedback" 
      },
      { status: 500 }
    );
  }
});
