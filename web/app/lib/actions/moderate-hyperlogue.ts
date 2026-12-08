"use server";

import { db } from "@/db";
import { hyperlogues, contentModeration } from "@/db/schema";
import { HyperlogueStatus } from "@/app/lib/types/hyperlogue";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/app/lib/auth/session";

interface ModerateHyperlogueParams {
  hyperlogueId: string;
  action: "accept" | "reject";
  rejectionReason?: string;
}

export async function moderateHyperlogue({
  hyperlogueId,
  action,
  rejectionReason,
}: ModerateHyperlogueParams) {
  const moderator = await requireRole("moderator");

  try {
    if (action === "reject") {
      await db.insert(contentModeration).values({
        entityType: "hyperlogue",
        entityId: hyperlogueId,
        action: "mask",
        reason: rejectionReason,
        moderatorId: moderator.id,
      });
    }

    // Update the hyperlogue status
    await db
      .update(hyperlogues)
      .set({
        status:
          action === "accept"
            ? HyperlogueStatus.PUBLISHED
            : HyperlogueStatus.CANCELLED,
      })
      .where(eq(hyperlogues.id, hyperlogueId));

    revalidatePath("/admin/moderation");
  } catch (error) {
    console.error("Error moderating hyperlogue:", error);
    throw new Error("Failed to moderate hyperlogue");
  }
}
