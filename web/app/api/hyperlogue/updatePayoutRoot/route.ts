import { db } from "@/db";
import { hyperlogues } from "@/db/schema";
import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { decrypt } from "@/app/lib/session";
import { withRateLimit } from "@/app/lib/server/rate-limit";
import { HyperlogueStatus } from "@/app/lib/types/hyperlogue";
import { hyperlogueCompletionNotification } from "@/app/services/email/emailService";

export const POST = withRateLimit(async function POST(req: NextRequest) {
  try {
    // Authentication check
    const token = (await cookies()).get("privy-token")?.value;
    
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

    const payload = await decrypt(token);
    const body = await req.json();
    const { hyperlogueId, txHash } = body;

    if (!hyperlogueId) {
      return NextResponse.json(
        { 
          error: "Missing hyperlogueId parameter",
          success: false
        },
        { status: 400 }
      );
    }

    // First, check if the authenticated user is the creator of the hyperlogue
    const hyperlogueData = await db
      .select({
        userId: hyperlogues.userId,
        status: hyperlogues.status,
        isPayoutRootPosted: hyperlogues.isPayoutRootPosted,
      })
      .from(hyperlogues)
      .where(eq(hyperlogues.id, hyperlogueId))
      .limit(1);

    if (hyperlogueData.length === 0) {
      return NextResponse.json(
        { 
          error: "Hyperlogue not found",
          success: false 
        },
        { status: 404 }
      );
    }

    // Verify user is the creator of the hyperlogue
    if (hyperlogueData[0].userId !== payload.sub) {
      return NextResponse.json(
        { 
          error: "Unauthorized: Only the creator can update payout status",
          success: false 
        },
        { status: 403 }
      );
    }

    // Update the hyperlogue status
    await db
      .update(hyperlogues)
      .set({ 
        isPayoutRootPosted: true,
        merkleRoot: body.merkleRoot || null,
        // Optional: Record the transaction hash for reference
        updatedAt: new Date().toISOString()
      })
      .where(eq(hyperlogues.id, hyperlogueId));

    if (hyperlogueData[0].status === HyperlogueStatus.COMPLETED && !hyperlogueData[0].isPayoutRootPosted) {
      await hyperlogueCompletionNotification(hyperlogueId).catch((error) =>
        console.error(`Error sending completion emails for hyperlogue ${hyperlogueId}:`, error)
      );
    }

    // Return success response
    return NextResponse.json({
      message: "Payout root status updated successfully",
      success: true,
      data: {
        txHash,
        isPayoutRootPosted: true
      }
    });
  } catch (error) {
    console.error("Error updating payout root status:", error);
    return NextResponse.json(
      { 
        error: "Internal server error",
        success: false 
      },
      { status: 500 }
    );
  }
});
