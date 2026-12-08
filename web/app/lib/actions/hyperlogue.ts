"use server";

import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { hyperlogues, submissions } from "@/db/schema";
import { cookies } from "next/headers";
import { decrypt } from "@/app/lib/session";
import { addNotification } from "@/app/lib/actions/notification";
import { sanitizeMarkdown, sanitizeText } from "@/app/lib/server/sanitize";
import { requireUser } from "@/app/lib/auth/session";
import { can } from "@/app/lib/auth/policy";
import { ForbiddenError } from "@/app/lib/auth/errors";

import {
  HyperlogueState,
  JoinHyperlogue,
  CreateHyperlogue,
  HyperlogueFormData,
  CreateHyperlogueState,
} from "@/app/lib/defination";

export async function joinHyperlogue(
  hyperlogueId: string,
  prevState: HyperlogueState,
  formData: FormData
) {
  // Validate form fields using Zod
  const validatedFields = JoinHyperlogue.safeParse({
    title: formData.get("title"),
    description: formData.get("description"),
  });

  // If form validation fails, return errors early. Otherwise, continue.
  if (!validatedFields.success) {
    return {
      errors: validatedFields.error.flatten().fieldErrors,
      message: "Missing Fields. Failed to Join Hyperlogue.",
      success: false,
    };
  }

  // Prepare data for insertion into the database
  // Sanitize inputs to prevent XSS attacks
  const title = sanitizeText(validatedFields.data.title);
  const description = sanitizeMarkdown(validatedFields.data.description);

  // Get the Privy access token
  const token = (await cookies()).get("privy-token")?.value;

  if (!token) {
    return {
      message: "Authentication Error: Failed to get user token.",
      success: false,
    };
  }

  const payload = await decrypt(token);

  if (!payload.sub) {
    return {
      message: "Authentication Error: Failed to get user ID.",
      success: false,
    };
  }

  // Insert data into the database
  try {
    const result = await db
      .insert(submissions)
      .values({
        hyperlogueId: hyperlogueId,
        userId: payload.sub,
        title: title,
        description: description,
      })
      .returning({ id: submissions.id });

    await db
      .update(hyperlogues)
      .set({
        // SAFETY: This is safe - using Drizzle's type-safe column reference, not user input
        participantCount: sql`${hyperlogues.participantCount} + 1`,
      })
      .where(eq(hyperlogues.id, hyperlogueId));

    // Return success status and the submission ID
    return {
      success: true,
      submissionId: result[0].id,
    };
  } catch (error) {
    // If a database error occurs, return a more specific error.
    return {
      message: "Database Error: Failed to Join Hyperlogue.",
      success: false,
    };
  }

  // Revalidate the cache for the invoices page
  revalidatePath("/hyperlogues");

  // Return success status instead of redirecting
  return { success: true };
}

export async function createOrUpdateHyperlogue(
  prevState: CreateHyperlogueState,
  formData: HyperlogueFormData
): Promise<CreateHyperlogueState> {
  // Validate form fields using Zod based on the current step
  let validatedFields;
  switch (formData.step) {
    case 1:
      validatedFields = CreateHyperlogue.pick({
        title: true,
        description: true,
      }).safeParse({
        title: formData.title,
        description: formData.description,
      });
      break;
    case 2:
      validatedFields = CreateHyperlogue.pick({
        minParticipants: true,
        evaluationsPerParticipant: true,
      }).safeParse({
        minParticipants: formData.minParticipants,
        evaluationsPerParticipant: formData.evaluationsPerParticipant,
      });
      break;
    case 3:
      validatedFields = CreateHyperlogue.pick({
        submissionDeadline: true,
        evaluationStartDate: true,
        evaluationPhaseLength: true,
      }).safeParse({
        submissionDeadline: formData.submissionDeadline,
        evaluationStartDate: formData.evaluationStartDate,
        evaluationPhaseLength: formData.evaluationPhaseLength,
      });
      break;
    default:
      return {
        message: "Invalid step. Failed to update Hyperlogue.",
        id: prevState.id,
      };
  }

  if (!validatedFields.success) {
    return {
      errors: validatedFields.error.flatten().fieldErrors,
      message: "Missing Fields. Failed to update Hyperlogue.",
      id: prevState.id,
    };
  }

  let user;
  try {
    user = await requireUser();
  } catch (error) {
    return {
      message:
        error instanceof ForbiddenError
          ? "You do not have permission to do this."
          : "Authentication Error: Failed to get user ID.",
      id: prevState.id,
    };
  }

  // Sanitize title and description if provided
  const sanitizedTitle = formData.title ? sanitizeText(formData.title) : "";
  const sanitizedDescription = formData.description ? sanitizeMarkdown(formData.description) : "";

  if (prevState.id) {
    const existing = await db.query.hyperlogues.findFirst({
      where: eq(hyperlogues.id, prevState.id),
      columns: { userId: true },
    });

    if (!existing) {
      return { message: "Hyperlogue not found.", id: prevState.id };
    }

    if (!can(user, "update", { type: "Hyperlogue", ownerId: existing.userId })) {
      return {
        message: "You do not have permission to edit this Hyperlogue.",
        id: prevState.id,
      };
    }

    // update db
    if (formData.step == 2) {
      await db
        .update(hyperlogues)
        .set({
          minParticipants: Number(formData.minParticipants),
          evaluationsPerParticipant: Number(formData.evaluationsPerParticipant),
        })
        .where(eq(hyperlogues.id, prevState.id));
      // Add notification for draft
      await addNotification(
        `Your Hyperlogue "${sanitizedTitle}" has been saved as a draft.`,
        `/hyperlogues/create`,
        "fyi"
      ).catch((error) => {
        console.error("Failed to release notification for save as draft:", error);
      });
      return {
        message: `Step ${formData.step} completed successfully`,
        id: prevState.id,
      };
    } else if (formData.step == 3) {
      const web3Values = formData.isWeb3
        ? {
            payoutAmount: formData.payoutAmount,
            payoutToken: formData.payoutToken,
            entranceFee: formData.entranceFee,
          }
        : {};

      console.log("web3Values", web3Values);
      await db
        .update(hyperlogues)
        .set({
          // evaluationStartDate: formData.evaluationStartDate,
          // submissionDeadline: formData.submissionDeadline,
          evaluationPhaseLength: Number(formData.evaluationPhaseLength),
          ...web3Values,
          status: "published",
        })
        .where(eq(hyperlogues.id, prevState.id));

      // addNotification("Your Hyperlogue has been created successfully!");

      // Revalidate the cache for the hyperlogues page and redirect the user.
      revalidatePath("/hyperlogues");
      redirect("/hyperlogues");
    } else {
      await db
        .update(hyperlogues)
        .set({
          title: sanitizedTitle,
          description: sanitizedDescription,
        })
        .where(eq(hyperlogues.id, prevState.id));

      // Add notification for draft
      await addNotification(
        `Your Hyperlogue "${sanitizedTitle}" has been saved as a draft.`,
        `/hyperlogues/create`,
        "fyi"
      ).catch((error) => {
        console.error("Failed to release notification for save as draft:", error);
      });
      return {
        message: `Step ${formData.step} completed successfully`,
        id: prevState.id,
      };
    }
  } else {
    // insert db
    const hyperlogueResponse = await db
      .insert(hyperlogues)
      .values({
        userId: user.id,
        title: sanitizedTitle,
        description: sanitizedDescription,
        status: "draft",
      })
      .returning({ id: hyperlogues.id });

    return {
      message: `Step ${formData.step} completed successfully`,
      id: hyperlogueResponse[0].id,
    };
  }
}
