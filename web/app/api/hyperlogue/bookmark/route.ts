import { NextResponse } from "next/server";
import { db } from "@/db";
import { eq, and } from "drizzle-orm";
import { hyperlogueBookmarks } from "@/db/schema";
import { validatePrivyToken } from "@/app/lib/server/utils";
import { withRateLimit } from "@/app/lib/server/rate-limit";

  /**
   * Toggles bookmarking a hyperlogue. If the hyperlogue is bookmarked, it will be unbookmarked.
   * If the hyperlogue is not bookmarked, it will be bookmarked.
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

    const { hyperlogueId } = await request.json();
    if (!hyperlogueId) {
      return NextResponse.json(
        { error: "Hyperlogue ID is required" },
        { status: 400 }
      );
    }

    // Try to delete first
    const deleteResult = await db
      .delete(hyperlogueBookmarks)
      .where(
        and(
          eq(hyperlogueBookmarks.userId, payload.sub),
          eq(hyperlogueBookmarks.hyperlogueId, hyperlogueId)
        )
      )
      .returning();

    // If nothing was deleted, try to insert
    if (deleteResult.length === 0) {
      await db
        .insert(hyperlogueBookmarks)
        .values({
          userId: payload.sub,
          hyperlogueId,
        })
        .onConflictDoNothing();
      return NextResponse.json({ success: true, bookmarked: true });
    }

    return NextResponse.json({ success: true, bookmarked: false });
  } catch (error) {
    console.error("Error toggling bookmark:", error);
    if (error instanceof Error && error.message.includes("foreign key")) {
      return NextResponse.json(
        { error: "Hyperlogue not found" },
        { status: 404 }
      );
    }
    return NextResponse.json(
      { error: "Failed to toggle bookmark" },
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
    const hyperlogueId = searchParams.get("hyperlogueId");

    if (!hyperlogueId) {
      return NextResponse.json(
        { error: "Hyperlogue ID is required" },
        { status: 400 }
      );
    }

    const bookmark = await db.query.hyperlogueBookmarks.findFirst({
      where: and(
        eq(hyperlogueBookmarks.userId, payload.sub),
        eq(hyperlogueBookmarks.hyperlogueId, hyperlogueId)
      ),
    });

    return NextResponse.json({ isBookmarked: !!bookmark });
  } catch (error) {
    console.error("Error checking bookmark status:", error);
    return NextResponse.json(
      { error: "Failed to check bookmark status" },
      { status: 500 }
    );
  }
});
