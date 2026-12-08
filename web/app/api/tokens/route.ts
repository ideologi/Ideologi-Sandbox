import { NextResponse } from "next/server";
import { getTokens } from "@/app/lib/query/token";
import { withRateLimit } from "@/app/lib/server/rate-limit";

export const GET = withRateLimit(async function GET(request: Request) {
  try {
    const tokens = await getTokens();
    return NextResponse.json(tokens);
  } catch (error) {
    console.error("Error fetching tokens:", error);
    return NextResponse.json(
      { error: "Failed to fetch tokens" },
      { status: 500 }
    );
  }
});
