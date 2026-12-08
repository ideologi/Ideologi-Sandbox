import { NextRequest, NextResponse } from "next/server";
import { validateAdminRequest } from "@/app/lib/admin-auth";
import {
  validateTokenWithRefresh,
  addRefreshHeadersIfNeeded,
} from "@/app/lib/server/token-refresh";
import { platformSettings } from "@/db/schema";
import { db } from "@/db";
import { eq } from "drizzle-orm";
import { getContractSettings } from "@/app/lib/server/contract-roles";
import { revalidateSettingsCache } from "@/app/lib/settings";
import { withRateLimit } from "@/app/lib/server/rate-limit";
import { requireRole } from "@/app/lib/auth/session";
import { withRoute } from "@/app/lib/auth/with-auth";

export const GET = withRateLimit(withRoute(async function GET(request: Request) {
  await requireRole("maintainer");
  try {
    // Get settings from contract (source of truth)
    const contractSettings = await getContractSettings();

    // Get additional settings from database (non-contract settings)
    const dbSettings = await db.query.platformSettings.findFirst();

    return NextResponse.json({
      success: true,
      data: {
        // Contract settings (source of truth)
        ...contractSettings,
        // Database-only settings
        autoModerateContent: dbSettings?.autoModerateContent ?? false,
        profanityFilterLevel: dbSettings?.profanityFilterLevel ?? "medium",
        requireEmailVerification: dbSettings?.requireEmailVerification ?? true,
        requireApproval: dbSettings?.requireApproval ?? false,
        emailNotificationsEnabled:
          dbSettings?.emailNotificationsEnabled ?? true,
        reminderHours: dbSettings?.reminderHours ?? 24,
        autoPublishHyperlogueAfterDeadline:
          dbSettings?.autoPublishHyperlogueAfterDeadline ?? false,
        minParticipantsFunded: dbSettings?.minParticipantsFunded ?? 12,
        minParticipantsUnfunded: dbSettings?.minParticipantsUnfunded ?? 12,
        minParticipantsTokenExchange: dbSettings?.minParticipantsTokenExchange ?? 12,
      },
    });
  } catch (error) {
    console.error("Settings fetch error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch settings" },
      { status: 500 },
    );
  }
}));

export const POST = withRateLimit(async function POST(request: NextRequest) {
  try {
    // Validate admin request
    const authResult = await validateAdminRequest(request);

    const body = authResult.body;

    // Handle database-only settings (not contract settings)
    const dbSettingsToUpdate = {
      autoModerateContent: body.autoModerateContent,
      profanityFilterLevel: body.profanityFilterLevel,
      requireEmailVerification: body.requireEmailVerification,
      requireApproval: body.requireApproval,
      emailNotificationsEnabled: body.emailNotificationsEnabled,
      reminderHours: body.reminderHours,
      autoPublishHyperlogueAfterDeadline:
        body.autoPublishHyperlogueAfterDeadline,
      tokenExchangeEnabledForAll: body.tokenExchangeEnabledForAll,
      tokenExchangeEnabledForWhitelisted:
        body.tokenExchangeEnabledForWhitelisted,
      minParticipantsFunded: body.minParticipantsFunded !== undefined
        ? Math.max(7, Number(body.minParticipantsFunded)) : undefined,
      minParticipantsUnfunded: body.minParticipantsUnfunded !== undefined
        ? Math.max(7, Number(body.minParticipantsUnfunded)) : undefined,
      minParticipantsTokenExchange: body.minParticipantsTokenExchange !== undefined
        ? Math.max(7, Number(body.minParticipantsTokenExchange)) : undefined,
    };

    // Remove undefined values
    Object.keys(dbSettingsToUpdate).forEach((key) => {
      if (
        dbSettingsToUpdate[key as keyof typeof dbSettingsToUpdate] === undefined
      ) {
        delete dbSettingsToUpdate[key as keyof typeof dbSettingsToUpdate];
      }
    });

    if (Object.keys(dbSettingsToUpdate).length > 0) {
      // Check if settings record exists
      const existingSettings = await db.query.platformSettings.findFirst();

      if (existingSettings) {
        // Update existing record
        await db
          .update(platformSettings)
          .set(dbSettingsToUpdate)
          .where(eq(platformSettings.id, existingSettings.id));
      } else {
        // Create new record
        await db.insert(platformSettings).values({
          ...dbSettingsToUpdate,
          singleton: true
        });
      }

      console.log("[Settings API] Database settings updated successfully");
      revalidateSettingsCache();
    }

    return NextResponse.json({
      success: true,
      message: "Database settings updated successfully",
    });
  } catch (error) {
    console.error("[Settings API] Error updating settings:", error);
    return NextResponse.json(
      { success: false, error: "Failed to update settings" },
      { status: 500 },
    );
  }
});

// New PATCH method for database-only settings updates
export const PATCH = withRateLimit(async function PATCH(request: NextRequest) {
  // First check if token needs refresh
  const tokenCheck = await validateTokenWithRefresh(request);
  if (!tokenCheck.isValid) {
    return tokenCheck.response!;
  }

  try {
    const { userId, walletAddress, permissions, body } =
      await validateAdminRequest(request);

    // Database-only settings updates
    const updates: any = {};

    if (permissions.isAdmin || permissions.isMaintainer) {
      if (body.autoModerateContent !== undefined) {
        updates.autoModerateContent = body.autoModerateContent;
      }
      if (body.profanityFilterLevel !== undefined) {
        updates.profanityFilterLevel = body.profanityFilterLevel;
      }
      if (body.requireEmailVerification !== undefined) {
        updates.requireEmailVerification = body.requireEmailVerification;
      }
      if (body.requireApproval !== undefined) {
        updates.requireApproval = body.requireApproval;
      }
      if (body.emailNotificationsEnabled !== undefined) {
        updates.emailNotificationsEnabled = body.emailNotificationsEnabled;
      }
      if (body.reminderHours !== undefined) {
        updates.reminderHours = body.reminderHours;
      }
      if (body.autoPublishHyperlogueAfterDeadline !== undefined) {
        updates.autoPublishHyperlogueAfterDeadline =
          body.autoPublishHyperlogueAfterDeadline;
      }
      if (body.tokenExchangeEnabledForAll !== undefined) {
        updates.tokenExchangeEnabledForAll = body.tokenExchangeEnabledForAll;
      }
      if (body.tokenExchangeEnabledForWhitelisted !== undefined) {
        updates.tokenExchangeEnabledForWhitelisted =
          body.tokenExchangeEnabledForWhitelisted;
      }
      if (body.minParticipantsFunded !== undefined) {
        updates.minParticipantsFunded = Math.max(7, Number(body.minParticipantsFunded));
      }
      if (body.minParticipantsUnfunded !== undefined) {
        updates.minParticipantsUnfunded = Math.max(7, Number(body.minParticipantsUnfunded));
      }
      if (body.minParticipantsTokenExchange !== undefined) {
        updates.minParticipantsTokenExchange = Math.max(7, Number(body.minParticipantsTokenExchange));
      }
    } else {
      return NextResponse.json(
        {
          success: false,
          error: "Insufficient permissions for database updates",
        },
        { status: 403 },
      );
    }

    // Only update database if there are changes
    if (Object.keys(updates).length > 0) {
      updates.updatedAt = new Date().toISOString();
      updates.updatedBy = userId;

      // Check if settings already exist
      const existingSettings = await db.query.platformSettings.findFirst();

      if (existingSettings) {
        await db.update(platformSettings).set(updates);
      } else {
        // Create minimal database record for app-specific settings only
        await db.insert(platformSettings).values({
          ...updates,
          singleton: true
        });
      }
      revalidateSettingsCache();
    }

    const response = NextResponse.json({
      success: true,
      message: "Database settings updated successfully",
      updatedFields: Object.keys(updates),
      userOpHash: body.userOpHash || null,
    });

    // Add refresh headers if token is close to expiring
    return addRefreshHeadersIfNeeded(response, tokenCheck.needsRefresh);
  } catch (error) {
    console.error("Database settings update error:", error);

    // Handle specific error types
    if (error instanceof Error) {
      if (
        error.message.includes("Privy") ||
        error.message.includes("token") ||
        error.message.includes("session")
      ) {
        return NextResponse.json(
          { success: false, error: "Failed to validate Privy token" },
          { status: 401 },
        );
      }
      if (
        error.message.includes("permission") ||
        error.message.includes("unauthorized")
      ) {
        return NextResponse.json(
          { success: false, error: error.message },
          { status: 403 },
        );
      }
    }

    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Internal Server Error",
      },
      { status: 500 },
    );
  }
});
