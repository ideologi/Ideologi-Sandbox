import "server-only";

import { db } from "@/db";
import { notifications } from "@/db/schema";
import { and, eq } from "drizzle-orm";

// Trusted server-side helper for system notifications. Writes to an arbitrary
// target user, so it must not be exposed as a client-callable server action.
export async function addNotificationWithUserId(
  userId: string,
  message: string,
  href: string,
  type: string,
  title?: string
) {
  try {
    try {
      const newNotification = await db
        .insert(notifications)
        .values({
          userId: userId,
          title: title,
          message: message,
          read: false,
          href: href,
          status: "sent",
          type,
          createdAt: new Date().toISOString(),
        })
        .returning();

      return { success: true, notification: newNotification[0], isDuplicate: false };
    } catch (insertError: any) {
      if (
        insertError.message?.includes("unique_notification") ||
        insertError.message?.includes("duplicate key")
      ) {
        const existingNotification = await db.query.notifications.findFirst({
          where: and(
            eq(notifications.userId, userId),
            eq(notifications.message, message),
            eq(notifications.href, href),
            eq(notifications.type, type)
          ),
        });

        return { success: true, notification: existingNotification, isDuplicate: true };
      }

      throw insertError;
    }
  } catch (error) {
    console.error("Failed to add notification:", error);
    return { success: false, error: "Failed to add notification" };
  }
}
