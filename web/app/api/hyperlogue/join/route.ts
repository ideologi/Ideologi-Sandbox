import { NextRequest, NextResponse } from "next/server";
import { createTransaction } from "@/app/lib/data";
import { addNotification } from "@/app/lib/actions/notification";
import { joinHyperlogue } from "@/app/lib/actions/hyperlogue";
import { cookies } from "next/headers";
import { decrypt } from "@/app/lib/session";
import { hyperlogueJoinedNotification, userFollowingNotification } from "@/app/services/email/emailService";
import { sanitizeText, sanitizeMarkdown } from "@/app/lib/server/sanitize";
import { withRateLimit } from "@/app/lib/server/rate-limit";
import { isDecimalAmount } from "@/app/lib/utils";

export const POST = withRateLimit(async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      hyperlogueId,
      hyperlogueTitle,
      formData,
      transactionAmount,
      platformFee,
      contributionFee,
      txHash
    } = body;

    if (!isDecimalAmount(platformFee) || !isDecimalAmount(contributionFee)) {
      return NextResponse.json(
        { error: "A valid platform fee and contribution fee are required." },
        { status: 400 }
      );
    }

    // Get the Privy access token
    const cookieStore = await cookies();
    const token = cookieStore.get("privy-token")?.value;

    if (!token) {
      return NextResponse.json(
        { error: "Authentication Error: Failed to get user token." },
        { status: 401 }
      );
    }

    const payload = await decrypt(token);

    if (!payload.sub) {
      return NextResponse.json(
        { error: "Authentication Error: Failed to get user ID." },
        { status: 401 }
      );
    }

    const userId = payload.sub;

    // Convert formData object to FormData instance with sanitization
    const serverFormData = new FormData();
    Object.entries(formData).forEach(([key, value]) => {
      // Sanitize user-provided content to prevent XSS
      if (key === "description") {
        serverFormData.append(key, sanitizeMarkdown(value as string));
      } else if (key === "title") {
        serverFormData.append(key, sanitizeText(value as string));
      } else {
        serverFormData.append(key, value as string);
      }
    });

    // Call the joinHyperlogue server action
    const joinResult = await joinHyperlogue(hyperlogueId, { message: null, errors: {}, success: false }, serverFormData);

    if (!joinResult.success) {
      return NextResponse.json(
        { error: joinResult.message || "Failed to join hyperlogue" },
        { status: 400 }
      );
    }

    // Create transaction record
    await createTransaction({
      userId,
      amount: transactionAmount || "0",
      type: "hyperlogue_participation",
      status: "completed",
      hyperlogueId,
      transactionHash: txHash,
      platformFee,
      contributionFee,
    });

    // Add notification (sanitize title to prevent XSS)
    const sanitizedHyperlogueTitle = sanitizeText(hyperlogueTitle || "");
    await addNotification(`You have successfully joined the hyperlogue: "${sanitizedHyperlogueTitle}"`, `/hyperlogues/${hyperlogueId}/insight`, "fyi")
      .catch(error => console.error(`Error adding notification for hyperlogue ${hyperlogueId}:`, error));

    await hyperlogueJoinedNotification(userId, hyperlogueId)
      .catch(error => console.error(`Error sending joined notification for hyperlogue ${hyperlogueId}:`, error));

    await userFollowingNotification(userId, "join", hyperlogueId)
      .catch(error => console.error(`Error sending join notification for hyperlogue ${hyperlogueId}:`, error));

    // Automatically bookmark the hyperlogue for the user
    // try {
    //   await db
    //     .insert(hyperlogueBookmarks)
    //     .values({
    //       userId,
    //       hyperlogueId,
    //     })
    //     .onConflictDoNothing();
    //   console.log(`Hyperlogue ${hyperlogueId} auto-bookmarked for user ${userId}`);
    // } catch (bookmarkError) {
    //   // Log the error but don't fail the join process
    //   console.error("Error auto-bookmarking hyperlogue:", bookmarkError);
    // }

    return NextResponse.json({
      success: true,
      message: "Successfully joined hyperlogue and created transaction record",
      refreshTimer: true
    });
  } catch (error) {
    console.error("Error in join hyperlogue API:", error);
    return NextResponse.json(
      { error: "Failed to process hyperlogue join request" },
      { status: 500 }
    );
  }
});
