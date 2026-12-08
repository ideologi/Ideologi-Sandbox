import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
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

// Token update validation schema
const tokenUpdateSchema = z.object({
  name: z.string().min(1, "Name is required"),
  symbol: z.string().min(1, "Symbol is required"),
  logo: optionalLogoSchema,
  decimals: z.number().int().min(0).max(18),
  address: z.string().trim().min(1, "Contract address is required"),
  active: z.boolean(),
  creationAllowed: z.boolean(),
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

type Params = Promise<{req:Request, id: string}>

// GET /api/admin/tokens/[id]
export const GET = withRateLimit(async function GET(
  request: NextRequest,
  { params }: { params: Params }
) {
  try {
    const authResult = await validateAdmin();
    if (!authResult.isAuthorized) {
      return NextResponse.json(
        { success: false, error: authResult.error },
        { status: 401 }
      );
    }

    const token = await db.query.supportedTokens.findFirst({
      where: eq(supportedTokens.id, (await params).id),
    });

    if (!token) {
      return NextResponse.json(
        { success: false, error: "Token not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(token);
  } catch (error) {
    console.error("Error fetching token:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch token" },
      { status: 500 }
    );
  }
});

// PUT /api/admin/tokens/[id]
export const PUT = withRateLimit(async function PUT(
  request: NextRequest,
  { params }: { params: Params }
) {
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
    let tokenData: z.infer<typeof tokenUpdateSchema>;
    try {
      tokenData = tokenUpdateSchema.parse(data);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return NextResponse.json(
          { success: false, error: error.errors },
          { status: 400 }
        );
      }
      throw error;
    }

    // Check if token exists
    const existingToken = await db.query.supportedTokens.findFirst({
      where: eq(supportedTokens.id, (await params).id),
    });

    if (!existingToken) {
      return NextResponse.json(
        { success: false, error: "Token not found" },
        { status: 404 }
      );
    }

    // Check if the address is already in use by another token
    if (tokenData.address !== existingToken.address) {
      const addressInUse = await db.query.supportedTokens.findFirst({
        where: eq(supportedTokens.address, tokenData.address),
      });

      if (addressInUse && addressInUse.id !== (await params).id) {
        return NextResponse.json(
          { success: false, error: "A token with this address already exists" },
          { status: 409 }
        );
      }
    }

    // Update token
    const [updatedToken] = await db
      .update(supportedTokens)
      .set({
        name: tokenData.name,
        symbol: tokenData.symbol,
        logo: tokenData.logo,
        decimals: tokenData.decimals,
        address: tokenData.address,
        active: tokenData.active,
        creationAllowed: tokenData.creationAllowed,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(supportedTokens.id, (await params).id))
      .returning();

    return NextResponse.json(updatedToken);
  } catch (error) {
    console.error("Error updating token:", error);
    return NextResponse.json(
      { success: false, error: "Failed to update token" },
      { status: 500 }
    );
  }
});

// PATCH /api/admin/tokens/[id]
// For quick updates to status fields only
export const PATCH = withRateLimit(async function PATCH(
  request: NextRequest,
  { params }: { params: Params }
) {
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
    try {
      patchTokenSchema.parse(data);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return NextResponse.json(
          { success: false, error: error.errors },
          { status: 400 }
        );
      }
      throw error;
    }

    // Check if token exists
    const existingToken = await db.query.supportedTokens.findFirst({
      where: eq(supportedTokens.id, (await params).id),
    });

    if (!existingToken) {
      return NextResponse.json(
        { success: false, error: "Token not found" },
        { status: 404 }
      );
    }

    // Update only the provided fields
    const updateData: any = {
      updatedAt: new Date().toISOString(),
    };

    if (data.active !== undefined) {
      updateData.active = data.active;
    }

    if (data.creationAllowed !== undefined) {
      updateData.creationAllowed = data.creationAllowed;
    }

    const [updatedToken] = await db
      .update(supportedTokens)
      .set(updateData)
      .where(eq(supportedTokens.id, (await params).id))
      .returning();

    return NextResponse.json(updatedToken);
  } catch (error) {
    console.error("Error updating token status:", error);
    return NextResponse.json(
      { success: false, error: "Failed to update token status" },
      { status: 500 }
    );
  }
});

// DELETE /api/admin/tokens/[id]
export const DELETE = withRateLimit(async function DELETE(
  request: NextRequest,
  { params }: { params: Params }
) {
  try {
    const authResult = await validateAdmin();
    if (!authResult.isAuthorized) {
      return NextResponse.json(
        { success: false, error: authResult.error },
        { status: 401 }
      );
    }

    // Check if token exists
    const existingToken = await db.query.supportedTokens.findFirst({
      where: eq(supportedTokens.id, (await params).id),
    });

    if (!existingToken) {
      return NextResponse.json(
        { success: false, error: "Token not found" },
        { status: 404 }
      );
    }

    // Delete token
    await db
      .delete(supportedTokens)
      .where(eq(supportedTokens.id, (await params).id));

    return NextResponse.json(
      { success: true, message: "Token deleted successfully" },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error deleting token:", error);
    return NextResponse.json(
      { success: false, error: "Failed to delete token" },
      { status: 500 }
    );
  }
});
