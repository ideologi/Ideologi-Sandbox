import { NextResponse, NextRequest } from "next/server";
import { cookies } from "next/headers";
import { db } from "@/db";
import { users } from "@/db/schema";
import { z } from "zod";
import { fetchUser, fetchPublicUser } from "@/app/lib/data";
import { decrypt } from "@/app/lib/session";
import {
  setRoleCookie,
  addPrivyUserRoleMetadata,
} from "@/app/lib/server/utils";
import { generateUniqueUsername } from "@/app/services/user/userService";
import { sendWelcomeEmail } from "@/app/services/email/emailService";
import { getUserByPrivyId, upsertUserByPrivyId } from "@/app/lib/db/user-helpers";
import { withRateLimit } from "@/app/lib/server/rate-limit";
import { getPrivyUserById } from "@/app/lib/server/privy";
import { env } from "@/env";

export const POST = withRateLimit(async function POST(request: Request) {
  try {
    // Identify the caller authoritatively from their verified Privy session.
    // The privyId is NEVER trusted from the request body: doing so would let any
    // caller create new accounts or overwrite another user's email/wallet by
    // supplying an arbitrary privyId.
    let privyId: string;
    try {
      const token = (await cookies()).get("privy-token")?.value;
      const payload = token ? await decrypt(token) : null;
      if (!payload || typeof payload.sub !== "string") {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      privyId = payload.sub;
    } catch {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const email: string | null =
      typeof body?.email === "string" ? body.email : null;
    const walletAddress: string | null =
      typeof body?.walletAddress === "string" ? body.walletAddress : null;

    // Check if user already exists to avoid generating a new username for existing users
    const existingUser = await getUserByPrivyId(privyId);

    // Server-side Terms & Conditions gate. The checkbox in the UI is advisory;
    // the authoritative consent record is on the Privy user (set by the
    // authenticated acceptTerms() call) and is verified here before a NEW
    // account is created. Existing users are not re-checked (consent was
    // captured at creation, and PHASE-3 wallet linking re-POSTs for them).
    if (!existingUser && env.REQUIRE_TERMS_ACCEPTANCE) {
      const privyUser = await getPrivyUserById(privyId);

      if (privyUser.status === "ok" && !privyUser.hasAcceptedTerms) {
        return NextResponse.json(
          {
            error: "Terms and Conditions must be accepted to create an account",
            code: "terms_not_accepted",
          },
          { status: 403 }
        );
      }

      if (privyUser.status !== "ok") {
        // Could not confirm consent (Privy unreachable, or the DID is unknown to
        // Privy). Fail closed: do not create the account on an unverifiable
        // consent state. 502 lets the client treat it as transient/retryable.
        console.error(
          "[api/user] Terms verification failed:",
          privyUser.status === "error" ? privyUser.detail : privyUser.status
        );
        return NextResponse.json(
          { error: "Could not verify Terms acceptance. Please try again." },
          { status: 502 }
        );
      }
    }

    // Only generate username for new users
    let username: string | null = null;
    if (!existingUser) {
      username = await generateUniqueUsername(email);
    }

    // Idempotent create-or-refresh. ON CONFLICT keeps concurrent/repeated
    // bootstrap requests for the same Privy account from raising a duplicate-key
    // error; a freshly generated username is only sent for genuinely new users.
    const { user: result } = await upsertUserByPrivyId({
      privyId,
      email: email || null,
      walletAddress: walletAddress || null,
      ...(username ? { username } : {}),
    });

    await Promise.all([
      setRoleCookie(result.role || "user"),
      addPrivyUserRoleMetadata(result.privyId, result.role || "user"),
    ]);

    // Send welcome email if this is a new user (not existing before)
    if (!existingUser && email) {
      await sendWelcomeEmail(result.privyId)
        .catch(error => console.error("Failed to send welcome email:", error));
    }

    return NextResponse.json(
      { success: true, userId: result.privyId },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error in user creation/update:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
});

export const GET = withRateLimit(async function GET(request: NextRequest) {
  try {
    // Reject unauthenticated callers with 401 before touching the data layer.
    // Without this guard a missing/expired session reaches fetchUser(), which
    // throws and is reported as a 500, which reads as a server fault, makes the
    // client retry it as an error, and hides the real "session not set yet"
    // state during the post-login handshake. 401 lets the client treat it as
    // "not authenticated" (return null / let the refresh interceptor heal it).
    let payload: Awaited<ReturnType<typeof decrypt>> | null = null;
    try {
      const token = (await cookies()).get("privy-token")?.value;
      payload = token ? await decrypt(token) : null;
    } catch {
      payload = null;
    }
    if (!payload || typeof payload.sub !== "string") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Fetch full user for role management (server-side only)
    const user = await fetchUser();

    if (!user) {
      return NextResponse.json(
        { error: "User not found" },
        { status: 404 }
      );
    }

    // Set role cookies using full user data (server-side only)
    await Promise.all([
      setRoleCookie(user.role || "user"),
      addPrivyUserRoleMetadata(user.privyId, user.role || "user"),
    ]);

    // Get public user data for client response
    const publicUser = await fetchPublicUser();

    return NextResponse.json(publicUser);
  } catch (error) {
    console.error("[API /user GET] Error fetching user:", error);
    if (error instanceof z.ZodError) {
      console.error("[API /user GET] Zod validation error:", error.errors);
      return NextResponse.json(
        { error: "Invalid user data format", details: error.errors },
        { status: 400 }
      );
    }
    console.error("[API /user GET] Returning 500 error due to exception");
    return NextResponse.json(
      { error: "Failed to fetch user" },
      { status: 500 }
    );
  }
});
