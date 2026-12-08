"use server";

import { db } from "@/db";
import { eq, desc } from "drizzle-orm";
import { notifications } from "@/db/schema";
import { requireUser } from "@/app/lib/auth/session";
import { authorize } from "@/app/lib/auth/authorize";

export async function createNotification(userId: string, message: string) {
  const user = await requireUser();
  authorize(user, "create", { type: "Notification", ownerId: userId });

  try {
    return await db.insert(notifications).values({
      userId,
      message,
      read: false,
    });
  } catch (error) {
    console.error('Error creating notification:', error);
    throw new Error('Failed to create notification');
  }
}

export async function deleteNotification(id: string) {
  const user = await requireUser();

  const existing = await db.query.notifications.findFirst({
    where: eq(notifications.id, id),
    columns: { userId: true },
  });
  if (!existing) {
    throw new Error('Notification not found');
  }
  authorize(user, "delete", { type: "Notification", ownerId: existing.userId });

  try {
    return await db.delete(notifications).where(eq(notifications.id, id));
  } catch (error) {
    console.error('Error deleting notification:', error);
    throw new Error('Failed to delete notification');
  }
}

export async function markNotificationAsRead(id: string) {
  const user = await requireUser();

  const existing = await db.query.notifications.findFirst({
    where: eq(notifications.id, id),
    columns: { userId: true },
  });
  if (!existing) {
    throw new Error('Notification not found');
  }
  authorize(user, "update", { type: "Notification", ownerId: existing.userId });

  try {
    return await db
      .update(notifications)
      .set({ read: true })
      .where(eq(notifications.id, id));
  } catch (error) {
    console.error('Error marking notification as read:', error);
    throw new Error('Failed to mark notification as read');
  }
}

export async function markAllNotificationsAsRead(userId: string) {
  const user = await requireUser();
  authorize(user, "update", { type: "Notification", ownerId: userId });

  try {
    return await db
      .update(notifications)
      .set({ read: true })
      .where(eq(notifications.userId, userId));
  } catch (error) {
    console.error('Error marking all notifications as read:', error);
    throw new Error('Failed to mark all notifications as read');
  }
}

export async function getNotifications(userId: string) {
  const user = await requireUser();
  authorize(user, "read", { type: "Notification", ownerId: userId });

  try {
    return await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt));
  } catch (error) {
    console.error('Error fetching notifications:', error);
    throw new Error('Failed to fetch notifications');
  }
}
