import { NextResponse } from "next/server";
import { db } from "@/db";
import { reports } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { validatePrivyToken } from "@/app/lib/server/utils";
import { z } from "zod";
import { withRateLimit } from "@/app/lib/server/rate-limit";

const createReportSchema = z.object({
  entityType: z.enum(["hyperlogue", "user", "submission"]),
  entityId: z.string(),
  reportedUserId: z.string(),
  reason: z.string().min(1, "Reason is required"),
});

export const POST = withRateLimit(async function POST(request: Request) {
  try {
    const payload = await validatePrivyToken();
    if (!payload?.sub) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const body = await request.json();
    const { entityType, entityId, reportedUserId, reason } = createReportSchema.parse(body);

    // Create the report
    const [newReport] = await db
      .insert(reports)
      .values({
        reporterId: payload.sub,
        entityType,
        entityId,
        reportedUserId,
        reason,
        status: "pending",
      })
      .returning();

    return NextResponse.json({ 
      success: true, 
      report: newReport 
    });
  } catch (error) {
    console.error("Error creating report:", error);
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid request data", details: error.errors },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Failed to create report" },
      { status: 500 }
    );
  }
});

export const GET = withRateLimit(async function GET(request: Request) {
  try {
    const payload = await validatePrivyToken();
    if (!payload?.sub) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    // Get reports created by the user
    const userReports = await db
      .select()
      .from(reports)
      .where(eq(reports.reporterId, payload.sub))
      .orderBy(desc(reports.createdAt));

    return NextResponse.json({ reports: userReports });
  } catch (error) {
    console.error("Error fetching reports:", error);
    return NextResponse.json(
      { error: "Failed to fetch reports" },
      { status: 500 }
    );
  }
});
