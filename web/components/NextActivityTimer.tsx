"use client";

import { useEffect, useState, useCallback } from "react";
import Image from "next/image";
import { NextActivityContext } from "@/app/hooks/useNextActivityRefresh";
import { activityEvents, ACTIVITY_EVENTS } from "@/app/lib/events";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface NextActivity {
  hyperlogueId: string;
  hyperlogueTitle: string;
  activityType: string;
  activityDescription: string;
  targetDate: string;
  isForInitiator: boolean;
  navigationUrl?: string;
}

interface TimeRemaining {
  days: number;
  hours: number;
  minutes: number;
}

interface NextActivityTimerProps {
  // Optional props for backward compatibility
  days?: number;
  hours?: number;
  minutes?: number;
}

const NextActivityTimer = ({
  days: propDays,
  hours: propHours,
  minutes: propMinutes,
}: NextActivityTimerProps) => {
  const [nextActivity, setNextActivity] = useState<NextActivity | null>(null);
  const [timeRemaining, setTimeRemaining] = useState<TimeRemaining>({
    days: propDays || 0,
    hours: propHours || 0,
    minutes: propMinutes || 0,
  });
  const [loading, setLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const fetchNextActivity = useCallback(async () => {
    try {
      setRefreshing(true);
      const response = await fetch("/api/next-activity");
      const data = await response.json();

      if (response.ok) {
        setNextActivity(data.nextActivity);
        setTimeRemaining(data.timeRemaining);
        setAuthenticated(true);
      } else {
        // User not authenticated or no activities
        setNextActivity(null);
        setTimeRemaining({ days: 0, hours: 0, minutes: 0 });
        setAuthenticated(false);
      }
    } catch (error) {
      console.error("Error fetching next activity:", error);
      setNextActivity(null);
      setTimeRemaining({ days: 0, hours: 0, minutes: 0 });
      setAuthenticated(false);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const updateCountdown = () => {
    if (!nextActivity) return;

    const now = new Date();
    const targetDate = new Date(nextActivity.targetDate);
    const timeDiff = targetDate.getTime() - now.getTime();

    if (timeDiff <= 0) {
      // Activity time has passed, refetch data to get next activity
      fetchNextActivity();
      return;
    }

    const days = Math.floor(timeDiff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((timeDiff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((timeDiff % (1000 * 60 * 60)) / (1000 * 60));

    setTimeRemaining({
      days: Math.max(0, days),
      hours: Math.max(0, hours),
      minutes: Math.max(0, minutes),
    });
  };

  const handleTimerClick = () => {
    if (nextActivity?.navigationUrl) {
      // Navigate to the activity
      window.location.href = nextActivity.navigationUrl;
    } else {
      // Fallback to refresh if no navigation URL
      fetchNextActivity();
    }
  };

  useEffect(() => {
    // Initial fetch
    fetchNextActivity();

    // Set up intervals for more dynamic updates
    const fetchInterval = setInterval(fetchNextActivity, 30 * 1000); // Refetch every 30 seconds for more responsive updates
    const countdownInterval = setInterval(updateCountdown, 15 * 1000); // Update countdown every 15 seconds

    // Listen for events that should trigger a refresh
    const handleRefresh = () => {
      fetchNextActivity();
    };

    activityEvents.on(ACTIVITY_EVENTS.REFRESH_TIMER, handleRefresh);
    activityEvents.on(ACTIVITY_EVENTS.HYPERLOGUE_JOINED, handleRefresh);
    activityEvents.on(ACTIVITY_EVENTS.HYPERLOGUE_CREATED, handleRefresh);
    activityEvents.on(ACTIVITY_EVENTS.EVALUATION_COMPLETED, handleRefresh);

    return () => {
      clearInterval(fetchInterval);
      clearInterval(countdownInterval);
      activityEvents.off(ACTIVITY_EVENTS.REFRESH_TIMER, handleRefresh);
      activityEvents.off(ACTIVITY_EVENTS.HYPERLOGUE_JOINED, handleRefresh);
      activityEvents.off(ACTIVITY_EVENTS.HYPERLOGUE_CREATED, handleRefresh);
      activityEvents.off(ACTIVITY_EVENTS.EVALUATION_COMPLETED, handleRefresh);
    };
  }, [fetchNextActivity]);

  useEffect(() => {
    // Update countdown when nextActivity changes
    if (nextActivity) {
      updateCountdown();
    }
  }, [nextActivity]);

  // If loading and no props provided, show loading state
  if (loading && !propDays && !propHours && !propMinutes) {
    return (
      <div className="inline-flex items-center gap-2 pl-2 pr-5 mr-2 bg-white md:border-0 text-xs sm:text-sm h-12 border-2 rounded-lg animate-pulse">
        <Image
          src={"/assets/black_activity.svg"}
          alt="logo"
          width={30}
          height={30}
          priority={true}
          className="h-4 w-4 sm:w-6 sm:h-6"
        />
        <div className="flex items-center gap-1 mr-4">
          <span className="font-bold max-md:hidden whitespace-nowrap mr-2">Next Activity</span>
          <span className="whitespace-nowrap">Loading...</span>
        </div>
      </div>
    );
  }

  // Validate and constrain the time values
  const validDays = Math.max(0, Math.floor(timeRemaining.days));
  const validHours = Math.max(0, Math.min(23, Math.floor(timeRemaining.hours)));
  const validMinutes = Math.max(0, Math.min(59, Math.floor(timeRemaining.minutes)));

  // Generate tooltip text
  const getTooltipText = () => {
    if (nextActivity) {
      const action = nextActivity.navigationUrl ? "Click to go to" : "Next activity:";
      return `${action} ${nextActivity.activityDescription} for "${nextActivity.hyperlogueTitle}"`;
    }
    return "No upcoming activities. Click to refresh.";
  };

  const contextValue = {
    refreshNextActivity: fetchNextActivity
  };

  return (
    <NextActivityContext.Provider value={contextValue}>
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <div
              className={`inline-flex items-center gap-2 pl-2 pr-5 mr-2 bg-white md:border-0 text-xs sm:text-sm h-12 border-2 rounded-lg cursor-pointer hover:bg-gray-50 transition-colors ${refreshing ? 'animate-pulse' : ''}`}
              onClick={handleTimerClick}
            >
              <Image
                src={"/assets/black_activity.svg"}
                alt="logo"
                width={30}
                height={30}
                priority={true}
                className="h-4 w-4 sm:w-6 sm:h-6"
              />
              <div className="flex items-center gap-1 mr-4">
                <span className="font-bold max-md:hidden whitespace-nowrap mr-2">Next Activity</span>
                <span className="whitespace-nowrap">
                  <span className="font-bold">{validDays}</span>{" "}
                  <span className="text-gray-500">days</span> :{" "}
                  <span className="font-bold">{validHours}</span>{" "}
                  <span className="text-gray-500">hrs</span> :{" "}
                  <span className="font-bold">
                    {validMinutes.toString().padStart(2, "0")}
                  </span>{" "}
                  <span className="text-gray-500">min</span>
                </span>
              </div>
            </div>
          </TooltipTrigger>
          <TooltipContent>
            <p>{getTooltipText()}</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </NextActivityContext.Provider>
  );
};

export default NextActivityTimer;
