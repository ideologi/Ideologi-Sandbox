"use server";

import path from "path";
import dotenv from "dotenv";
dotenv.config({
  path: path.resolve(__dirname, "../.env"), // Adjust the path if needed
});

import { faker } from "@faker-js/faker";
import { users, hyperlogues, submissions } from "./schema";
import { eq, lt, and, desc, sql, count } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as {
  conn: postgres.Sql | undefined;
};

const conn = globalForDb.conn ?? postgres(process.env.DATABASE_URL!);
if (process.env.NODE_ENV !== "production") globalForDb.conn = conn;

const db = drizzle(conn, { schema });

async function seed() {
  try {
    const userIds = await getExistingUsers();
    if (userIds.length === 0) {
      console.log("No existing users found. Please create users first.");
      return;
    }

    const hyperlogueIds = await generateHyperlogues(userIds, 50);
    await generateSubmissions(userIds, hyperlogueIds);

    console.log("Seed process completed successfully");
  } catch (error) {
    console.error("Error during seeding:", error);
    throw error;
  }
}

async function getExistingUsers(): Promise<string[]> {
  const result = await db
    .select({
      privyId: users.privyId,
      name: users.firstName,
      email: users.email,
    })
    .from(users)
    .where(
      lt(
        users.createdAt,
        new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString()
      )
    );

  console.log(result);

  return result.map((user) => user.privyId);
}

async function generateHyperlogues(
  userIds: string[],
  count: number
): Promise<string[]> {
  const hyperlogueIds: string[] = [];
  for (let i = 0; i < count; i++) {
    const minParticipants = faker.number.int({ min: 1, max: 20 });
    const participantCount = faker.number.int({
      min: minParticipants,
      max: minParticipants + 10,
    });

    const hyperlogue = await db
      .insert(hyperlogues)
      .values({
        title: faker.lorem.sentence(),
        description: faker.lorem.paragraph(),
        userId: faker.helpers.arrayElement(userIds),
        isPublic: faker.datatype.boolean(),
      })
      .returning({ id: hyperlogues.id });

    hyperlogueIds.push(hyperlogue[0].id);
  }
  console.log(`Generated ${count} hyperlogues`);
  return hyperlogueIds;
}

async function generateSubmissions(
  userIds: string[],
  hyperlogueIds: string[]
): Promise<void> {
  for (const hyperlogueId of hyperlogueIds) {
    const hyperlogue = await db
      .select()
      .from(hyperlogues)
      .where(eq(hyperlogues.id, hyperlogueId))
      .limit(1);
    if (hyperlogue.length === 0) continue;

    const creatorId = hyperlogue[0].userId;
    const participantCount = hyperlogue[0].participantCount || 0;

    const availableUserIds = userIds.filter((id) => id !== creatorId);

    for (let i = 0; i < participantCount; i++) {
      const submitterId = faker.helpers.arrayElement(availableUserIds);
      await db.insert(submissions).values({
        hyperlogueId: hyperlogueId,
        userId: submitterId,
        title: faker.lorem.sentence(),
        description: faker.lorem.paragraph(),
        mindshare: null, // Mindshare is not set initially
        rewardAmount: null, // Reward amount is not set initially
        claimStatus: "NOT_CLAIMED",
        merkleProof: null, // Merkle proof is not set initially
      });
    }
  }
  console.log(`Generated submissions for ${hyperlogueIds.length} hyperlogues`);
}

// seed().catch((error) => {
//   console.error("Seed process failed:", error);
//   process.exit(1);
// });

// getExistingUsers();

async function fixSubmissionsUniqueness() {
  try {
    // Step 1: Fetch all submissions
    const allSubmissions = await db
      .select()
      .from(submissions)
      .orderBy(desc(submissions.createdAt));

    // Step 2: Create a Set to track unique combinations
    const uniqueCombos = new Set<string>();
    const submissionsToKeep: typeof allSubmissions = [];
    const submissionsToDelete: typeof allSubmissions = [];

    // Step 3: Iterate through submissions
    for (const submission of allSubmissions) {
      const comboKey = `${submission.hyperlogueId}-${submission.userId}`;

      if (!uniqueCombos.has(comboKey)) {
        // This is a new unique combination
        uniqueCombos.add(comboKey);
        submissionsToKeep.push(submission);
      } else {
        // This is a duplicate
        submissionsToDelete.push(submission);
      }
    }

    // Step 4: Delete duplicate submissions
    for (const submission of submissionsToDelete) {
      await db
        .delete(submissions)
        .where(
          and(
            eq(submissions.id, submission.id),
            eq(submissions.hyperlogueId, submission.hyperlogueId),
            eq(submissions.userId, submission.userId)
          )
        );
    }

    console.log(`Kept ${submissionsToKeep.length} unique submissions`);
    console.log(`Deleted ${submissionsToDelete.length} duplicate submissions`);

    // Step 5: Update hyperlogue participant counts
    const fetchedHyperlogues = await db
      .select()
      .from(submissions)
      .groupBy(submissions.hyperlogueId);
    for (const hyperlogue of fetchedHyperlogues) {
      const [val] = await db
        .select({ count: count() })
        .from(submissions)
        .where(eq(submissions.hyperlogueId, hyperlogue.hyperlogueId));

      await db
        .update(hyperlogues)
        .set({ participantCount: val.count })
        .where(eq(hyperlogues.id, hyperlogue.hyperlogueId));
    }

    console.log("Updated hyperlogue participant counts");
  } catch (error) {
    console.error("Error fixing submissions uniqueness:", error);
  }
}

// Run the function
// fixSubmissionsUniqueness().then(() =>
//   console.log("Finished fixing submissions uniqueness")
// );
