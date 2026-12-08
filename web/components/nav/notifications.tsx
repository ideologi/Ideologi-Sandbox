"use client";

import { useState } from "react";
import { Bell, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import Image from "next/image";
import NotificationsNoneSharpIcon from "@mui/icons-material/NotificationsNoneSharp";
import { markNotificationAsRead, markAllNotificationsAsRead } from "@/app/lib/data";
import Link from "next/link";

type Notification = {
  id: string;
  message: string;
  createdAt: string;
};

type NotificationsProps = {
  initialNotifications: Notification[];
  userId: string;
};

export function Notifications({ initialNotifications, userId }: NotificationsProps) {
  const [notifications, setNotifications] =
    useState<Notification[]>(initialNotifications);

  const handleMarkAsRead = async (id: string) => {
    try {
      await markNotificationAsRead(id);
      setNotifications((prev) => prev.filter((n) => n.id !== id));
    } catch (error) {
      console.error("Error marking notification as read:", error);
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      await markAllNotificationsAsRead(userId);
      setNotifications([]);
    } catch (error) {
      console.error("Error marking all notifications as read:", error);
    }
  };

  // Get only the top 3 most recent notifications for display
  const displayNotifications = notifications.slice(0, 3);
  const totalNotifications = notifications.length;

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return {
      date: date.toLocaleDateString(),
      time: date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild className="border-none">
        <Button variant="outline" size="icon" className="relative">
          <Image
            src={"/assets/notifications.svg"}
            alt="Notifications"
            width={24}
            height={24}
          />
          {totalNotifications > 0 && (
            <span className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-red-500 text-[10px] font-medium text-white grid place-items-center">
              {totalNotifications}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[380px]">
        <div className="flex items-center justify-between p-4">
          <h2 className="text-lg font-semibold">Notifications</h2>
        </div>
        <ScrollArea className="h-[400px]">
          {totalNotifications === 0 ? (
            <div className="flex items-center justify-center h-[400px] p-4 text-center text-sm text-gray-500">
              No new notifications
            </div>
          ) : (
            <>
              {displayNotifications.map((notification) => {
                const { date, time } = formatDate(notification.createdAt);
                return (
                  <div
                    key={notification.id}
                    className="p-4 hover:bg-gray-100 border-b"
                  >
                    <div className="flex justify-between items-start mb-2">
                      <div className="flex-1">
                        <p className="text-sm whitespace-wrap max-w-full">{notification.message}</p>
                      </div>
                      <div className="text-right ml-4">
                        <p className="text-xs text-gray-500">{date}</p>
                        <p className="text-xs font-bold">{time}</p>
                      </div>
                    </div>
                    <div className="flex justify-start gap-2 mt-3">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-xs"
                        onClick={() => handleMarkAsRead(notification.id)}
                      >
                        Dismiss
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-xs"
                        asChild
                      >
                        <Link href="/profile/alerts">Learn more</Link>
                      </Button>
                    </div>
                  </div>
                );
              })}
            </>
          )}
        </ScrollArea>
        <div className="p-3 border-t flex flex-col gap-2">
          <Button
            variant="default"
            className="text-sm bg-black hover:bg-gray-800 w-full"
            asChild
          >
            <Link href="/profile/alerts">View all</Link>
          </Button>
          <Button
            variant="outline"
            className="text-sm bg-white w-full"
            onClick={handleMarkAllAsRead}
          >
            Clear all
          </Button>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
