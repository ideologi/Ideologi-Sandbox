import { decrypt } from "@/app/lib/session";
import { getUnreadNotifications } from "@/app/lib/data";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { withRateLimit } from "@/app/lib/server/rate-limit";

export const GET = withRateLimit(async function GET(request: Request) {
  // Get the Privy access token
  const token = (await cookies()).get("privy-token")?.value;
  if (!token) {
    return NextResponse.json({ error: "No Privy token found in cookies" }, { status: 401 });
  }

  let payload;
  try {
    payload = await decrypt(token);
  } catch (error) {
    return NextResponse.json({ error: "Failed to decrypt token" }, { status: 401 });
  }

  if (!payload.sub) {
    return NextResponse.json({ error: "No sub field in payload" }, { status: 401 });
  }

  // Fetch notifications for the user
  const notifications = await getUnreadNotifications();

  return NextResponse.json({
    notifications: notifications ?? [],
    userId: payload.sub,
  });
});
