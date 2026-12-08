import { NextResponse } from "next/server";
import { validateAdminAccess } from "@/app/lib/server/utils";
import { eq } from "drizzle-orm";
import { supportedTokens } from "@/db/schema";
import { db } from "@/db";
import { z } from "zod";
import { withRateLimit } from "@/app/lib/server/rate-limit";
import { getTokenAddressError } from "@/app/lib/currency";

const optionalLogoSchema = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? null : value),
  z.string().trim().url("Logo must be a valid URL").nullable().optional()
);

// Token validation schema
const tokenSchema = z.object({
  name: z.string().min(1, "Name is required"),
  symbol: z.string().min(1, "Symbol is required"),
  logo: optionalLogoSchema,
  decimals: z.number().int().min(0).max(18),
  address: z.string().trim().min(1, "Contract address is required"),
  active: z.boolean().default(false),
  creationAllowed: z.boolean().default(false),
}).superRefine((token, ctx) => {
  const addressError = getTokenAddressError(token.address);
  if (addressError) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["address"], message: addressError });
  }
});

// Validation schema for patch requests
const patchTokenSchema = z.object({
  active: z.boolean().optional(),
  creationAllowed: z.boolean().optional(),
});

// Validate admin authorization using contract-based roles
async function validateAdmin() {
  const { isAuthorized, error } = await validateAdminAccess();
  
  if (!isAuthorized) {
    return { isAuthorized: false, error: error || "Unauthorized" };
  }

  return { isAuthorized: true };
}

// GET /api/admin/tokens
export const GET = withRateLimit(async function GET(request: Request) {
  try {
    const authResult = await validateAdmin();
    if (!authResult.isAuthorized) {
      return NextResponse.json(
        { success: false, error: authResult.error },
        { status: 401 }
      );
    }

    const tokens = await db.query.supportedTokens.findMany({
      orderBy: (token, { desc }) => [desc(token.createdAt)],
    });

    return NextResponse.json(tokens);
  } catch (error) {
    console.error("Error fetching tokens:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch tokens" },
      { status: 500 }
    );
  }
});

// POST /api/admin/tokens
export const POST = withRateLimit(async function POST(request: Request) {
  try {
    const authResult = await validateAdmin();
    if (!authResult.isAuthorized) {
      return NextResponse.json(
        { success: false, error: authResult.error },
        { status: 401 }
      );
    }

    const data = await request.json();

    // Validate the incoming data
    let tokenData: z.infer<typeof tokenSchema>;
    try {
      tokenData = tokenSchema.parse(data);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return NextResponse.json(
          { success: false, error: error.errors },
          { status: 400 }
        );
      }
      throw error;
    }

    // Check if a token with the same address already exists
    const existingToken = await db.query.supportedTokens.findFirst({
      where: eq(supportedTokens.address, tokenData.address),
    });

    if (existingToken) {
      return NextResponse.json(
        { success: false, error: "A token with this address already exists" },
        { status: 409 }
      );
    }

    // Create new token
    const timestamp = new Date().toISOString();
    const [newToken] = await db
      .insert(supportedTokens)
      .values({
        logo: tokenData.logo,
        name: tokenData.name,
        symbol: tokenData.symbol,
        decimals: tokenData.decimals,
        address: tokenData.address,
        active: tokenData.active,
        creationAllowed: tokenData.creationAllowed,
        createdAt: timestamp,
        updatedAt: timestamp,
      })
      .returning();

    return NextResponse.json(newToken, { status: 201 });
  } catch (error) {
    console.error("Error creating token:", error);
    return NextResponse.json(
      { success: false, error: "Failed to create token" },
      { status: 500 }
    );
  }
});
