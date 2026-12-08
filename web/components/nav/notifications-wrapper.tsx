import { decrypt } from "@/app/lib/session";
import { Notifications } from "./notifications";
import { getUnreadNotifications } from "@/app/lib/data";
import { cookies } from "next/headers";

export async function NotificationsWrapper() {
  // Get the Privy access token
  const token = (await cookies()).get("privy-token")?.value;
  if (!token) {
    console.error("No Privy token found in cookies");
    return null; // or return a component indicating the user needs to log in
  }

  let payload;
  try {
    payload = await decrypt(token);
  } catch (error) {
    console.error("Failed to decrypt token:", error);
    return null; // or return an error component
  }

  if (!payload.sub) {
    console.error("No sub field in payload");
    return null; // or return an error component
  }

  const notifications = await getUnreadNotifications();

  return <Notifications initialNotifications={notifications ?? []} userId={payload.sub} />;
}
