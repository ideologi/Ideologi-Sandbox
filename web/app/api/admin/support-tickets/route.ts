export const dynamic = 'force-dynamic';

import { NextResponse } from "next/server";
import { validateAdminAccess } from "@/app/lib/server/utils";
import { db } from "@/db";
import { decrypt } from "@/app/lib/utils/encryption";
import { withRateLimit } from "@/app/lib/server/rate-limit";

export const GET = withRateLimit(async function GET(request: Request) {
  try {
    // Verify admin status using contract-based roles
    const { isAuthorized } = await validateAdminAccess();
    if (!isAuthorized) {
      return new NextResponse("Forbidden", { status: 403 });
    }

    const tickets = await db.query.supportTickets.findMany({
      with: {
        user: {
          columns: {
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
      orderBy: (tickets, { desc }) => [desc(tickets.createdAt)],
    });

    // Decrypt email addresses in the response
    const ticketsWithDecryptedEmails = tickets.map(ticket => ({
      ...ticket,
      user: ticket.user ? {
        ...ticket.user,
        email: ticket.user.email ? decrypt(ticket.user.email) : null,
      } : null,
    }));

    return NextResponse.json(ticketsWithDecryptedEmails);
  } catch (error) {
    console.error("Error fetching support tickets:", error);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
});
