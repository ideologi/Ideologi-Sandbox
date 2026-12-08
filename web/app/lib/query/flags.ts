import { db } from "@/db";
import { hyperlogueFlags } from "@/db/schema";
import { eq, and, isNull } from "drizzle-orm";
import { fetchUser } from "../data";
import { FlagStatus } from "@/app/lib/types/moderation";

export const getHyperlogueFlags = async () => {
  try {
    const user = await fetchUser();
    if (!user) return [];

    return await db.query.hyperlogueFlags.findMany({
      where: and(
        eq(hyperlogueFlags.userId, user.privyId),
        eq(hyperlogueFlags.status, FlagStatus.PENDING),
        isNull(hyperlogueFlags.flaggedInsightId)
      ),
    });
  } catch (error) {
    console.error("Error fetching hyperlogue flags:", error);
    return [];
  }
};
