import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  hyperlogueFormSchema,
  HyperlogueFormData,
} from "@/app/lib/types/hyperlogue";
import { hyperlogues, supportedTokens } from "@/db/schema";
import { db } from "@/db";
import { and, eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { decrypt } from "@/app/lib/session";
import { revalidatePath } from "next/cache";
import { HyperlogueStatus, HyperlogueCategory } from "@/app/lib/constants";
import { createTransaction } from "@/app/lib/data";
import { publicClient } from "@/app/lib/server/public-client";
import { hyperlogueCreatedNotification, userFollowingNotification } from "@/app/services/email/emailService";
import { addNotification } from "@/app/lib/actions/notification";
import { sanitizeMarkdown, sanitizeText } from "@/app/lib/server/sanitize";
import { withRateLimit } from "@/app/lib/server/rate-limit";
import { getAllSettings } from "@/app/lib/settings";
import { resolveCurrency } from "@/app/lib/currency";
import { isDecimalAmount } from "@/app/lib/utils";
import { redactText } from "@/app/lib/server/redaction";

// Helper function to convert frontend DateTime to backend timestamp
function convertToTimestamp(dateTime: { date: Date; time: Date }): string {
  return new Date(
    dateTime.date.getFullYear(),
    dateTime.date.getMonth(),
    dateTime.date.getDate(),
    dateTime.time.getHours(),
    dateTime.time.getMinutes()
  ).toISOString();
}

function ensureNumericString(input: string | number): string {
  if (typeof input === "number") {
    return input.toString();
  }
  // Remove all non-digit characters except decimal points
  // Also ensure only one decimal point is allowed
  const cleaned = input.replace(/[^\d.]/g, "");
  const parts = cleaned.split('.');
  if (parts.length > 2) {
    // If multiple decimal points, keep only the first one
    return parts[0] + '.' + parts.slice(1).join('');
  }
  return cleaned;
}

// Convert frontend form data to database schema
function convertFormToDbSchema(
  formData: HyperlogueFormData,
  userId: string,
  status: HyperlogueStatus,
  supportedTokens?: any[]
) {
  // Helper function to find token by ID
  const findTokenById = (tokenId: string) => {
    return supportedTokens?.find(token => token.id === tokenId);
  };

  // Base schema - sanitize user-provided content to prevent XSS
  const baseSchema = {
    userId: userId,
    title: sanitizeText(formData.inquest),
    description: sanitizeMarkdown(formData.description || ""),
    license: formData.licenses[0],
    isPublic: true,
    isPaid: formData.isPaid,
    hyperlogueType: formData.hyperlogueType,
    minParticipants: formData.minParticipants,
    maxParticipants: formData.maxParticipants,
    matchesToEvaluate: formData.matchesToEvaluate,
    submissionDeadline: convertToTimestamp(formData.schedule.submissionPeriod),
    evaluationStartDate: convertToTimestamp(formData.schedule.evaluationStart),
    evaluationCompletionDate: convertToTimestamp(
      formData.schedule.evaluationEnd
    ),
    insightPublishingDate: convertToTimestamp(
      formData.schedule.insightPublishing
    ),
    status: status,
  };

  // Add type-specific fields
  if (formData.hyperlogueType === HyperlogueCategory.FREE) {
    return {
      ...baseSchema,
      amount: null,
      payoutAmount: "0",
      entranceFee: "0",
      initiatorContribution: "0",
      participationContributionMinimum: "0",
      payoutToken: null,
      payoutTokenSymbol: null,
      payoutTokenDecimals: null,
      participationToken: null,
      participationTokenSymbol: null,
      participationTokenDecimals: null,
      participationContributionAmount: null,
      initiatorToken: null,
      initiatorTokenSymbol: null,
      initiatorTokenDecimals: null,
      tokenRedemptionDate: null,
    };
  }

  if (formData.hyperlogueType === HyperlogueCategory.TOKEN_EXCHANGE) {
    // Token Exchange specific fields
    const payoutToken = findTokenById(formData.financials.initiatorToken || formData.financials.token);
    const participantToken = findTokenById(formData.financials.participationToken || "");

    return {
      ...baseSchema,
      // Token Exchange fields
      initiatorContribution: ensureNumericString(formData.financials.initiatorContribution),
      participationContributionMinimum: ensureNumericString(formData.financials.participationContributionAmount || formData.financials.participationContribution || "0"),
      payoutToken: payoutToken?.address || null,
      payoutTokenSymbol: payoutToken?.symbol || null,
      payoutTokenDecimals: payoutToken?.decimals || null,
      participationToken: participantToken?.address || null,
      participationTokenSymbol: participantToken?.symbol || null,
      participationTokenDecimals: participantToken?.decimals || null,
      initiatorToken: payoutToken?.address || null,
      initiatorTokenSymbol: payoutToken?.symbol || null,
      initiatorTokenDecimals: payoutToken?.decimals || null,
      tokenRedemptionDate: formData.schedule.tokenRedemption
        ? convertToTimestamp(formData.schedule.tokenRedemption)
        : null,
    };
  } else {
    // Crowdfund hyperlogue fields
    const token = findTokenById(formData.financials.token);

    if (status !== HyperlogueStatus.DRAFT) {
      const currency = resolveCurrency(token?.address, supportedTokens ?? []);
      return {
        ...baseSchema,
        initiatorContribution: ensureNumericString(formData.financials.initiatorContribution),
        participationContributionMinimum: ensureNumericString(formData.financials.participationContribution),
        payoutToken: currency.address,
        payoutTokenSymbol: currency.symbol,
        payoutTokenDecimals: currency.decimals,
      };
    }

    return {
      ...baseSchema,
      initiatorContribution: ensureNumericString(formData.financials.initiatorContribution),
      participationContributionMinimum: ensureNumericString(formData.financials.participationContribution),
      payoutTokenSymbol: token?.symbol || formData.financials.token.toUpperCase(),
      payoutToken: token?.address || null,
      payoutTokenDecimals: token?.decimals || null,
    };
  }
}

function convertStringToDate(dateString: string): Date {
  const date = new Date(dateString);
  if (isNaN(date.getTime())) {
    throw new Error("Invalid date string");
  }
  return date;
}

export const POST = withRateLimit(async function POST(req: NextRequest): Promise<Response> {
  try {
    const body = await req.json();
    const { formData, action, hyperlogueId, txHash } = body;

    if (action !== "draft" && !txHash) {
      return NextResponse.json(
        {
          success: false,
          message: "Transaction hash is required",
          data: { status: "ERROR" },
        },
        { status: 400 }
      );
    }

    // const transaction = await publicClient.getTransaction({
    //   hash: txHash,
    // });

    // if(!transaction) {
    //   return NextResponse.json(
    //     {
    //       success: false,
    //       message: "Transaction not found",
    //       data: { status: "ERROR" },
    //     },
    //     { status: 400 }
    //   );
    // }

    // console.log("Transaction from:", transaction.from);
    // console.log("Transaction:", transaction);

    let transactionReceipt;
    let isPaid = false;
    if (txHash) {
      transactionReceipt = await publicClient.getTransactionReceipt({
        hash: txHash,
      });

      if (!transactionReceipt) {
        return NextResponse.json(
          {
            success: false,
            message: "Transaction receipt not found",
            data: { status: "ERROR" },
          },
          { status: 400 }
        );
      } else {
        isPaid = true;
      }
    }

    const parsedFormData = {
      ...formData,
      isPaid,
      schedule: {
        submissionPeriod: {
          date: new Date(formData.schedule.submissionPeriod.date),
          time: new Date(formData.schedule.submissionPeriod.time),
        },
        evaluationStart: {
          date: new Date(formData.schedule.evaluationStart.date),
          time: new Date(formData.schedule.evaluationStart.time),
        },
        evaluationEnd: {
          date: new Date(formData.schedule.evaluationEnd.date),
          time: new Date(formData.schedule.evaluationEnd.time),
        },
        insightPublishing: {
          date: new Date(formData.schedule.insightPublishing.date),
          time: new Date(formData.schedule.insightPublishing.time),
        },
        tokenRedemption: formData.schedule.tokenRedemption ? {
          date: new Date(formData.schedule.tokenRedemption.date),
          time: new Date(formData.schedule.tokenRedemption.time),
        } : undefined,
      },
    };

    const validatedForm = hyperlogueFormSchema.parse(parsedFormData);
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

    if (!payload.sub) {
      return NextResponse.json(
        {
          message: "Authentication Error: Failed to get user ID.",
          success: false,
          data: { status: "ERROR" },
        },
        { status: 401 }
      );
    }

    const userId = payload.sub;

    // Fetch supported tokens for token resolution
    const tokens = await db.select().from(supportedTokens);

    if (action === "draft") {
      if (!validatedForm.inquest) {
        return NextResponse.json(
          {
            success: false,
            message: "Title is required for draft",
            data: { status: HyperlogueStatus.DRAFT },
          },
          { status: 400 }
        );
      }

      if (hyperlogueId) {
        try {
          const updateData = convertFormToDbSchema(
            validatedForm,
            userId,
            HyperlogueStatus.DRAFT,
            tokens
          );
          console.log("Updating existing hyperlogue with ID:", hyperlogueId);
          console.log("Update data:", updateData);

          const updatedHyperlogue = await db
            .update(hyperlogues)
            .set(updateData)
            .where(
              and(
                eq(hyperlogues.id, hyperlogueId),
                eq(hyperlogues.userId, userId)
              )
            )
            .returning({ id: hyperlogues.id });

          console.log("Database update result:", updatedHyperlogue);

          return NextResponse.json({
            success: true,
            message: "Draft updated successfully",
            data: {
              id: hyperlogueId, // Use the original ID that we know exists
              status: HyperlogueStatus.DRAFT,
            },
          });
        } catch (dbError: any) {
          console.error("Database error while updating hyperlogue:", dbError);
          return NextResponse.json(
            {
              success: false,
              message: `Database error during update: ${dbError.message || "Unknown database error"}`,
              data: { status: "ERROR" },
            },
            { status: 500 }
          );
        }
      } else {
        const newHyperlogue = await db
          .insert(hyperlogues)
          .values({
            ...convertFormToDbSchema(validatedForm, userId, HyperlogueStatus.DRAFT, tokens),
          })
          .returning({ id: hyperlogues.id });

        return NextResponse.json({
          success: true,
          message: "Draft created successfully",
          data: {
            id: newHyperlogue[0].id,
            status: HyperlogueStatus.DRAFT,
          },
        });
      }
    }

    if (action === "publish") {
      console.log("Publishing hyperlogue with ID:", hyperlogueId);

      try {
        // Make sure hyperlogueId is defined and properly formatted
        if (!hyperlogueId) {
          console.error("Missing required hyperlogueId for publishing");
          return NextResponse.json(
            {
              success: false,
              message: "Missing required hyperlogueId for publishing",
              data: { status: "ERROR" },
            },
            { status: 400 }
          );
        }

        if (!isDecimalAmount(body.platformFee) || !isDecimalAmount(body.contributionFee)) {
          return NextResponse.json(
            {
              success: false,
              message: "A valid platform fee and contribution fee are required for publishing",
              data: { status: "ERROR" },
            },
            { status: 400 }
          );
        }

        // First, check if this hyperlogue already exists (might be an update)
        const existingHyperlogue = await db
          .select({ id: hyperlogues.id })
          .from(hyperlogues)
          .where(eq(hyperlogues.id, hyperlogueId))
          .limit(1);

        if (existingHyperlogue.length > 0) {
          console.log("Hyperlogue already exists with ID:", hyperlogueId);
          return NextResponse.json(
            {
              success: false,
              message: "Hyperlogue already exists with this ID",
              data: { status: "ERROR" },
            },
            { status: 400 }
          );
        }

        // Defaults to the moderator gate if the setting cannot be read.
        let requireApproval = true;
        try {
          const settings = await getAllSettings();
          requireApproval = settings?.requireApproval ?? false;
        } catch (settingsError) {
          console.error(
            "Failed to read platform settings while publishing, falling back to moderator approval:",
            settingsError
          );
        }

        const publishStatus = requireApproval
          ? HyperlogueStatus.UNPUBLISHED
          : HyperlogueStatus.PUBLISHED;

        // Convert form data to DB schema with more comprehensive error handling
        let dbData;
        try {
          dbData = {
            id: hyperlogueId,
            ...convertFormToDbSchema(
              validatedForm,
              userId,
              publishStatus,
              tokens
            ),
          };
          console.log("Prepared data for DB insert:", JSON.stringify(dbData, null, 2));
        } catch (conversionError) {
          console.error("Error converting form data to DB schema:", conversionError);
          return NextResponse.json(
            {
              success: false,
              message: `Data conversion error: ${conversionError instanceof Error ? conversionError.message : "Unknown error"}`,
              data: { status: "ERROR" },
            },
            { status: 400 }
          );
        }

        let publishedHyperlogue;

        console.log("Inserting new hyperlogue:", hyperlogueId);
        try {
          // Explicitly ensure all required fields are present
          if (!dbData.title) {
            throw new Error("Title is required");
          }
          if (!dbData.userId) {
            throw new Error("User ID is required");
          }

          // Insert with full object returned
          publishedHyperlogue = await db
            .insert(hyperlogues)
            .values(dbData)
            .returning();

          // console.log("Hyperlogue insert result:", publishedHyperlogue);
        } catch (insertError) {
          console.error("Error inserting hyperlogue:", insertError);
          throw insertError;
        }

        if (!publishedHyperlogue || publishedHyperlogue.length === 0) {
          console.error("Database operation succeeded but returned no data");
          return NextResponse.json(
            {
              success: false,
              message: "Failed to create hyperlogue record - no ID returned",
              data: { status: "ERROR" },
            },
            { status: 500 }
          );
        }

        // Double-check the record was actually created to prevent foreign key errors later
        const verifyHyperlogue = await db
          .select({ id: hyperlogues.id })
          .from(hyperlogues)
          .where(eq(hyperlogues.id, hyperlogueId))
          .limit(1);

        console.log("Verification query result:", verifyHyperlogue);

        if (verifyHyperlogue.length === 0) {
          console.error("Failed to verify hyperlogue creation in database. This will cause foreign key errors.");
          return NextResponse.json(
            {
              success: false,
              message: "Failed to verify hyperlogue creation in database",
              data: { status: "ERROR" },
            },
            { status: 500 }
          );
        }

        // Now create the transaction since we've verified the hyperlogue exists
        const txHash = body.txHash;

        const contributionAmount = body.contributionAmount || validatedForm.financials.initiatorContribution;

        await createTransaction({
          userId: userId, // Using the userId from the token
          amount: contributionAmount,
          type: "deposit",
          status: "completed",
          hyperlogueId: hyperlogueId,
          transactionHash: txHash,
          platformFee: body.platformFee,
          contributionFee: body.contributionFee,
        });

        // Create notification for hyperlogue creation (sanitize title to prevent XSS)
        addNotification(
          `You have successfully created a new hyperlogue: "${sanitizeText(validatedForm.inquest)}"`,
          `/hyperlogues/${hyperlogueId}`,
          "fyi"
        );

        await hyperlogueCreatedNotification(hyperlogueId)
          .catch(error => console.error(`Error sending under creation notification for hyperlogue ${hyperlogueId}:`, error));

        // await userFollowingNotification(userId, "create", hyperlogueId)
        //   .catch(error => console.error(`Error sending under creation notification for hyperlogue ${hyperlogueId}:`, error));

        // Revalidate the cache for the hyperlogues page and redirect the user.
        revalidatePath("/hyperlogues");

        console.log("Successfully completed hyperlogue publication process");
        return NextResponse.json({
          success: true,
          message: "Hyperlogue published successfully",
          data: {
            id: hyperlogueId,
            status: publishStatus,
          },
        });
      } catch (dbError: any) {
        console.error("Database error while publishing hyperlogue:", dbError);
        return NextResponse.json(
          {
            success: false,
            message: `Database error: ${dbError.message || "Unknown database error"}`,
            data: { status: "ERROR" },
          },
          { status: 500 }
        );
      }
    }

    return NextResponse.json(
      {
        success: false,
        message: "Invalid action specified",
        data: { status: "ERROR" },
      },
      { status: 400 }
    );
  } catch (error) {
    console.error("Error processing hyperlogue:", error);
    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof z.ZodError
            ? "Validation failed"
            : "Failed to process hyperlogue",
        data: { status: "ERROR" },
      },
      { status: 400 }
    );
  }
});

export const GET = withRateLimit(async function GET(req: NextRequest): Promise<Response> {
  try {
    const { searchParams } = new URL(req.url);
    const hyperlogueId = searchParams.get("id");

    if (!hyperlogueId) {
      return NextResponse.json(
        {
          success: false,
          message: "Hyperlogue ID is required",
          data: { status: "ERROR" },
        },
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

    const hyperlogue = await db.query.hyperlogues.findFirst({
      where: and(
        eq(hyperlogues.id, hyperlogueId),
        eq(hyperlogues.userId, userId)
      ),
    });

    if (!hyperlogue) {
      return NextResponse.json(
        {
          success: false,
          message: "Hyperlogue not found",
          data: { status: "ERROR" },
        },
        { status: 404 }
      );
    }

    const formData: HyperlogueFormData = {
      inquest: redactText(hyperlogue.title, hyperlogue.moderationStatus),
      description: redactText(hyperlogue.description || "", hyperlogue.moderationStatus),
      hyperlogueType: hyperlogue.hyperlogueType as HyperlogueCategory,
      minParticipants: hyperlogue.minParticipants || 12,
      maxParticipants: hyperlogue.maxParticipants || 100,
      matchesToEvaluate: hyperlogue.matchesToEvaluate || 5,
      licenses: hyperlogue.license ? [hyperlogue.license] : [],
      status: hyperlogue.status as HyperlogueStatus || HyperlogueStatus.UNPUBLISHED,
      isPaid: hyperlogue.isPaid || false,
      financials: {
        token: (hyperlogue.payoutTokenSymbol?.toLowerCase() as "eth") || "eth",
        initiatorContribution: hyperlogue.initiatorContribution || "0",
        participationContribution: hyperlogue.participationContributionMinimum || "0",
        agencyFee: hyperlogue.agencyFeePercentage?.toString() || "0",
        payoutAmount: hyperlogue.payoutAmount || "0",
        payoutToken: (hyperlogue.payoutTokenSymbol?.toLowerCase() as "eth") || "eth",
        payoutTokenDecimals: 18, // Default for ETH
        // Token Exchange fields
        participationToken: hyperlogue.participationToken || "",
        participationTokenDecimals: hyperlogue.participationTokenDecimals || undefined,
        participationTokenSymbol: hyperlogue.participationTokenSymbol || "",
        participationContributionAmount: hyperlogue.participationContributionAmount || "",
        initiatorToken: hyperlogue.initiatorToken || "",
        initiatorTokenDecimals: hyperlogue.initiatorTokenDecimals || undefined,
        initiatorTokenSymbol: hyperlogue.initiatorTokenSymbol || "",
      },
      schedule: {
        submissionPeriod: {
          date: convertStringToDate(hyperlogue.submissionDeadline ?? ""),
          time: convertStringToDate(hyperlogue.submissionDeadline ?? ""),
        },
        evaluationStart: {
          date: convertStringToDate(hyperlogue.evaluationStartDate ?? ""),
          time: convertStringToDate(hyperlogue.evaluationStartDate ?? ""),
        },
        evaluationEnd: {
          date: convertStringToDate(hyperlogue.evaluationCompletionDate ?? ""),
          time: convertStringToDate(hyperlogue.evaluationCompletionDate ?? ""),
        },
        insightPublishing: {
          date: convertStringToDate(hyperlogue.insightPublishingDate ?? ""),
          time: convertStringToDate(hyperlogue.insightPublishingDate ?? ""),
        },
        tokenRedemption: hyperlogue.tokenRedemptionDate ? {
          date: convertStringToDate(hyperlogue.tokenRedemptionDate),
          time: convertStringToDate(hyperlogue.tokenRedemptionDate),
        } : undefined,
      },
    };

    return NextResponse.json({
      success: true,
      message: "Hyperlogue loaded successfully",
      data: {
        id: hyperlogue.id,
        status: hyperlogue.status,
        formData,
      },
    });
  } catch (error) {
    console.error("Error loading hyperlogue:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Failed to load hyperlogue",
        data: { status: "ERROR" },
      },
      { status: 500 }
    );
  }
});
