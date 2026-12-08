import { NextRequest, NextResponse } from "next/server";
import { validatePrivyToken } from "./utils";

/**
 * Middleware helper to handle token validation with refresh signals
 * This provides a consistent way to handle token validation across admin routes
 */
export async function validateTokenWithRefresh(request: NextRequest): Promise<{
  isValid: boolean;
  payload?: any;
  needsRefresh: boolean;
  response?: NextResponse;
}> {
  try {
    const payload = await validatePrivyToken();

    // Check if token is close to expiring and should be refreshed proactively
    let needsRefresh = false;
    if (payload.exp) {
      const expirationTime = payload.exp * 1000;
      const currentTime = Date.now();
      const timeUntilExpiry = expirationTime - currentTime;
      const tenMinutes = 10 * 60 * 1000;

      if (timeUntilExpiry < tenMinutes) {
        needsRefresh = true;
      }
    }

    return {
      isValid: true,
      payload,
      needsRefresh
    };
  } catch (error) {
    console.log("Token validation failed:", error);

    // Determine the specific error type for better client handling
    let errorMessage = "Authentication failed";
    if (error instanceof Error) {
      if (error.message.includes("expired")) {
        errorMessage = "Authentication token has expired";
      } else if (error.message.includes("invalid")) {
        errorMessage = "Authentication token is invalid";
      } else if (error.message.includes("No authentication token")) {
        errorMessage = "No authentication token found";
      }
    }

    // Create response that signals token refresh is needed
    const response = NextResponse.json(
      {
        success: false,
        error: errorMessage,
        needsRefresh: true
      },
      { status: 401 }
    );

    // Set header to signal client-side refresh
    response.headers.set('X-Token-Needs-Refresh', 'true');

    return {
      isValid: false,
      needsRefresh: true,
      response
    };
  }
}

/**
 * Helper to add refresh headers to successful responses when token is close to expiring
 */
export function addRefreshHeadersIfNeeded(response: NextResponse, needsRefresh: boolean): NextResponse {
  if (needsRefresh) {
    response.headers.set('X-Token-Needs-Refresh', 'true');
  }
  return response;
}
