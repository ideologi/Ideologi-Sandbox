import { db } from "@/db";
import { submissions } from "@/db/schema";
import { and, eq } from "drizzle-orm";

// Check if a user has already submitted to a specific hyperlogue
export async function hasUserJoinedHyperlogue(
  userId: string,
  hyperlogueId: string
) {
  const submission = await db.query.submissions.findFirst({
    where: and(
      eq(submissions.userId, userId),
      eq(submissions.hyperlogueId, hyperlogueId)
    ),
  });
  
  return !!submission; // Returns true if submission exists, false otherwise
}
