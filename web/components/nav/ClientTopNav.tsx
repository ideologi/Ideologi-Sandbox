"use client";

import ProfileNav from "./profilenav";
import Search from "@/app/ui/search";
import { Suspense, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import NextActivityTimer from "../NextActivityTimer";
import { Notifications } from "./notifications";
import ResponsiveLogo from "./ResponsiveLogo";

export default function ClientTopNav() {
  const [notifications, setNotifications] = useState([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const pathname = usePathname();

  useEffect(() => {
    const fetchNotifications = async () => {
      try {
        const res = await fetch("/api/notifications");
        if (res.ok) {
          const data = await res.json();
          setNotifications(data.notifications || []);
          setUserId(data.userId || null);
        }
      } catch (e) {
        // Optionally handle error
      }
      setLoading(false);
    };
    fetchNotifications();
  }, []);

  // Show timer always, except when on homepage and user is not logged in
  const shouldShowTimer = !(pathname === "/" && !userId);

  return (
    <header className="flex items-center mx-4 py-4">
      <div className="flex w-full items-center space-x-2 sm:space-x-4">
        <ResponsiveLogo />
        <div className="flex-1 min-w-0 max-w-md">
          <Suspense>
            <Search placeholder="Search" />
          </Suspense>
        </div>
      </div>
      <div className="flex gap-2 items-center">
        {/* Notifications dropdown */}
        {userId && !loading && (
          <Notifications initialNotifications={notifications} userId={userId} />
        )}
        {/* Only show timer when user is logged in and not on homepage */}
        {shouldShowTimer && (
          <div className="hidden sm:block">
            <NextActivityTimer />
          </div>
        )}
        <ProfileNav />
      </div>
    </header>
  );
}