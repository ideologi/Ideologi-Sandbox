import { db } from "@/db";
import { submissions } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { decrypt } from "@/app/lib/session";
import { withRateLimit } from "@/app/lib/server/rate-limit";

export const GET = withRateLimit(async function GET(req: NextRequest) {
  try {
    // Authentication check
    const token = (await cookies()).get("privy-token")?.value;
    const payload = await decrypt(token);

    if (!token) {
      return NextResponse.json(
        {
          message: "Authentication Error: Failed to get user token.",
          success: false,
          data: { status: "ERROR" },
        },
        { status: 401 }
      );
    }

    const url = new URL(req.url);
    const hyperlogueId = url.searchParams.get("hyperlogueId");
    const userId = url.searchParams.get("userId");

    if (!hyperlogueId || !payload.sub) {
      return NextResponse.json(
        { error: "Missing hyperlogueId or userId parameter" },
        { status: 400 }
      );
    }

    // Query the database to check if the user has a submission for this hyperlogue
    const userSubmissions = await db
      .select({ 
        id: submissions.id,
        claimStatus: submissions.claimStatus 
      })
      .from(submissions)
      .where(
        and(
          eq(submissions.hyperlogueId, hyperlogueId),
          eq(submissions.userId, payload.sub)
        )
      )
      .limit(1);

    // Return whether the user has a submission and its claim status
    return NextResponse.json({
      hasSubmission: userSubmissions.length > 0,
      claimStatus: userSubmissions.length > 0 ? userSubmissions[0].claimStatus : null,
      success: true,
    });
  } catch (error) {
    console.error("Error checking user submission:", error);
    return NextResponse.json(
      { 
        error: "Internal server error",
        success: false 
      },
      { status: 500 }
    );
  }
});
