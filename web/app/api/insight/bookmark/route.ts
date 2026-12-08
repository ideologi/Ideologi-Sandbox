import { NextResponse } from "next/server";
import { db } from "@/db";
import { eq, and } from "drizzle-orm";
import { insightBookmarks } from "@/db/schema";
import { validatePrivyToken } from "@/app/lib/server/utils";
import { withRateLimit } from "@/app/lib/server/rate-limit";

/**
 * Toggles bookmarking an insight. If the insight is bookmarked, it will be unbookmarked.
 * If the insight is not bookmarked, it will be bookmarked.
 *
 * @param {Request} request - The incoming request
 * @returns {NextResponse} - The response containing the result of the operation
 */
export const POST = withRateLimit(async function POST(request: Request) {
  try {
    const payload = await validatePrivyToken();
    if (!payload?.sub) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const { submissionId } = await request.json();
    if (!submissionId) {
      return NextResponse.json(
        { error: "Submission ID is required" },
        { status: 400 }
      );
    }

    // Try to delete first
    const deleteResult = await db
      .delete(insightBookmarks)
      .where(
        and(
          eq(insightBookmarks.userId, payload.sub),
          eq(insightBookmarks.submissionId, submissionId)
        )
      )
      .returning();

    // If nothing was deleted, try to insert
    if (deleteResult.length === 0) {
      await db
        .insert(insightBookmarks)
        .values({
          userId: payload.sub,
          submissionId,
        })
        .onConflictDoNothing();
      return NextResponse.json({ success: true, bookmarked: true });
    }

    return NextResponse.json({ success: true, bookmarked: false });
  } catch (error) {
    console.error("Error toggling insight bookmark:", error);
    if (error instanceof Error && error.message.includes("foreign key")) {
      return NextResponse.json(
        { error: "Insight not found" },
        { status: 404 }
      );
    }
    return NextResponse.json(
      { error: "Failed to toggle insight bookmark" },
      { status: 500 }
    );
  }
});

export const GET = withRateLimit(async function GET(request: Request) {
  try {
    const payload = await validatePrivyToken();
    if (!payload?.sub) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const submissionId = searchParams.get("submissionId");

    if (!submissionId) {
      return NextResponse.json(
        { error: "Submission ID is required" },
        { status: 400 }
      );
    }

    const bookmark = await db.query.insightBookmarks.findFirst({
      where: and(
        eq(insightBookmarks.userId, payload.sub),
        eq(insightBookmarks.submissionId, submissionId)
      ),
    });

    return NextResponse.json({ isBookmarked: !!bookmark });
  } catch (error) {
    console.error("Error checking insight bookmark status:", error);
    return NextResponse.json(
      { error: "Failed to check insight bookmark status" },
      { status: 500 }
    );
  }
});
