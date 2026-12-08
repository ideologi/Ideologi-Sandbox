"use server";

import { db } from "@/db";
import { notifications } from "@/db/schema";
import { cookies } from "next/headers";
import { decrypt } from "@/app/lib/session";
import { and, eq } from "drizzle-orm";

export async function addNotification(message: string, href: string, type: string, title?: string) {
  try {
    // Get the Privy access token
    const token = (await cookies()).get("privy-token")?.value;

    if (!token) {
      return {
        message: "Authentication Error: Failed to get user token.",
      };
    }

    const payload = await decrypt(token);

    if (!payload.sub) {
      return {
        message: "Authentication Error: Failed to get user ID.",
      };
    }

    // Try to insert the notification - database unique constraint will prevent duplicates
    try {
      const newNotification = await db.insert(notifications).values({
        userId: payload.sub,
        title: title,
        message: message,
        read: false,
        href: href,
        status: "sent",
        type,
        createdAt: new Date().toISOString(),
      }).returning();

      console.log('New notification created:', {
        userId: payload.sub,
        message: message.substring(0, 50) + '...',
        notificationId: newNotification[0].id
      });

      return { success: true, notification: newNotification[0], isDuplicate: false };
    } catch (insertError: any) {
      // Check if it's a unique constraint violation (duplicate)
      if (insertError.message?.includes('unique_notification') || insertError.message?.includes('duplicate key')) {
        console.log('Duplicate notification prevented by database constraint:', {
          userId: payload.sub,
          message: message.substring(0, 50) + '...'
        });

        // Find and return the existing notification
        const existingNotification = await db.query.notifications.findFirst({
          where: and(
            eq(notifications.userId, payload.sub),
            eq(notifications.message, message),
            eq(notifications.href, href),
            eq(notifications.type, type)
          )
        });

        return { success: true, notification: existingNotification, isDuplicate: true };
      }

      // If it's not a duplicate error, re-throw
      throw insertError;
    }
  } catch (error) {
    console.error("Failed to add notification:", error);
    return { success: false, error: "Failed to add notification" };
  }
}
