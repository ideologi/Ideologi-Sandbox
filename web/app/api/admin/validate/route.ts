import { NextRequest, NextResponse } from "next/server";
import { validateTokenWithRefresh } from "@/app/lib/server/token-refresh";
import { validateAdminAccess } from "@/app/lib/admin-auth";
import { getAccessiblePages } from "@/app/lib/admin-roles";
import { withRateLimit } from "@/app/lib/server/rate-limit";

/**
 * Simple endpoint to validate if user has admin access
 * Used by client-side admin layout to check permissions
 */
export const GET = withRateLimit(async function GET(request: NextRequest) {
  // First check if token needs refresh
  const tokenCheck = await validateTokenWithRefresh(request);
  if (!tokenCheck.isValid) {
    return tokenCheck.response!;
  }

  try {
    const { userId, walletAddress, dbRole, permissions } = await validateAdminAccess();

    return NextResponse.json({
      success: true,
      hasAdminAccess: true,
      userId,
      walletAddress,
      dbRole,
      accessiblePages: getAccessiblePages(dbRole),
      permissions
    });
  } catch (error) {
    console.error("Admin validation error:", error);

    if (error instanceof Error) {
      if (error.message.includes("Privy") || error.message.includes("token") || error.message.includes("session")) {
        return NextResponse.json(
          { success: false, error: "Failed to validate Privy token" },
          { status: 401 }
        );
      }
      if (error.message.includes("permission") || error.message.includes("unauthorized") || error.message.includes("Unauthorized")) {
        return NextResponse.json(
          { success: false, error: error.message },
          { status: 403 }
        );
      }
    }

    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : "Internal Server Error" },
      { status: 500 }
    );
  }
});
