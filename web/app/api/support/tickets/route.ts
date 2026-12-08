import { NextResponse } from "next/server";
import { validatePrivyToken } from "@/app/lib/server/utils";
import { db } from "@/db";
import { supportTickets } from "@/db/schema";
import { withRateLimit } from "@/app/lib/server/rate-limit";
import { sanitizeMarkdown, sanitizeText } from "@/app/lib/server/sanitize";
import { z } from "zod";

const createTicketSchema = z.object({
  title: z.string().min(1, "Title is required").max(200, "Title is too long"),
  category: z.enum(["general", "technical", "billing", "feature", "bug"]),
  priority: z.enum(["low", "medium", "high", "urgent"]).default("medium"),
  content: z.string().min(1, "Content is required").max(5000, "Content is too long"),
});

export const POST = withRateLimit(async function POST(request: Request) {
  try {
    const payload = await validatePrivyToken();
    if (!payload?.sub) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const parsed = createTicketSchema.safeParse(await request.json());
    if (!parsed.success) {
      return new NextResponse("Invalid request data", { status: 400 });
    }
    const { title, category, priority, content } = parsed.data;

    // Sanitize user-supplied fields before storing (XSS backstop).
    const sanitizedTitle = sanitizeText(title);
    const sanitizedContent = sanitizeMarkdown(content);

    if (!sanitizedTitle || !sanitizedContent) {
      return new NextResponse("Missing required fields", { status: 400 });
    }

    const ticket = await db
      .insert(supportTickets)
      .values({
        userId: payload.sub,
        title: sanitizedTitle,
        category,
        priority,
        content: sanitizedContent,
        status: "open",
      })
      .returning();

    return NextResponse.json(ticket[0]);
  } catch (error) {
    console.error("Error creating support ticket:", error);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
});

export const GET = withRateLimit(async function GET(request: Request) {
  try {
    const payload = await validatePrivyToken();
    if (!payload?.sub) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const userId = payload.sub;
    const tickets = await db.query.supportTickets.findMany({
      where: (tickets, { eq: equal }) => equal(tickets.userId, userId),
      orderBy: (tickets, { desc }) => [desc(tickets.createdAt)],
    });

    return NextResponse.json(tickets);
  } catch (error) {
    console.error("Error fetching support tickets:", error);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
});
