"use client";

import Breadcrumb from "@/app/ui/hyperlogues/breadcrumbs";
import Image from "next/image";
import Link from "next/link";
import { useState, useEffect } from "react";
import { stripMarkdown } from "@/app/lib/utils";

interface HyperlogueHeaderProps {
  title: string;
  subtitle: string;
  authorImage: string;
  authorId: string;
  deadlinetext?: string;
  stats: {
    participants: number;
    crowdfund: string;
    completionDate: number | string;
  };
  showHeader?: boolean;
  truncateDescription?: boolean;
}

export const HyperlogueHeader = ({
  title = "How should we get to the moon?",
  subtitle = "One small step at a time...",
  authorImage = "/assets/default_profile.svg",
  authorId = "",
  deadlinetext = "Submission Deadline",
  stats = {
    participants: 0,
    crowdfund: "0",
    completionDate: "23 Sep 2024",
  },
  showHeader = false,
  truncateDescription = false,
}: HyperlogueHeaderProps) => {
  const [timeLeft, setTimeLeft] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0 });

  useEffect(() => {
    const calculateTimeLeft = () => {
      let completionTime: number;

      if (typeof stats.completionDate === 'number') {
        completionTime = stats.completionDate;
      } else if (typeof stats.completionDate === 'string') {
        if (stats.completionDate === "TBD" || !stats.completionDate) {
          setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0 });
          return;
        }

        const parsed = new Date(stats.completionDate).getTime();
        if (isNaN(parsed)) {
          setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0 });
          return;
        }
        completionTime = parsed;
      } else {
        setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0 });
        return;
      }

      const now = new Date().getTime();
      const difference = completionTime - now;

      if (difference > 0) {
        const days = Math.floor(difference / (1000 * 60 * 60 * 24));
        const hours = Math.floor((difference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const minutes = Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((difference % (1000 * 60)) / 1000);

        setTimeLeft({ days, hours, minutes, seconds });
      } else {
        setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0 });
      }
    };

    calculateTimeLeft();
    const timer = setInterval(calculateTimeLeft, 1000);

    return () => clearInterval(timer);
  }, [stats.completionDate]);

  return (
    <div className="pl-2 sm:pl-10">
      {showHeader ? (
        <h1 className="text-xl font-bold text-gray-900 mb-4">
          Hyperlogue Insights
        </h1>
      ) : null}

      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-4">
        <div className="flex gap-3 min-w-0">
          <Link href={`/profile/${authorId}`} className="flex-shrink-0">
            <Image
              src={authorImage || "/assets/default_profile.svg"}
              alt="Author"
              width={60}
              height={60}
              className="rounded-full w-14 h-14 sm:w-20 sm:h-20"
            />
          </Link>

          <div className="space-y-1 min-w-0">
            <h2 className="text-lg sm:text-2xl font-semibold text-gray-900">{title}</h2>
            <p className="text-neutral-600 font-normal text-sm sm:text-base">
              {truncateDescription ? (
                <span className="line-clamp-2">{stripMarkdown(subtitle)}</span>
              ) : (
                stripMarkdown(subtitle)
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-shrink-0">
          <div className="flex flex-col items-center justify-center">
            <p className="text-base text-gray-500 font-medium ">
              {deadlinetext}
            </p>
            <div className="flex gap-2">
              {/* Show HH:MM:SS format when less than 60 seconds remaining */}
              {timeLeft.days === 0 && timeLeft.hours === 0 && timeLeft.minutes === 0 && timeLeft.seconds < 60 ? (
                <>
                  <div className="flex flex-col items-center">
                    <p className="font-bold text-gray-900">{String(timeLeft.hours).padStart(2, '0')}</p>
                    <p className="text-xs text-gray-900 mt-1">hrs</p>
                  </div>
                  <p className="font-bold text-gray-900 self-start">:</p>
                  <div className="flex flex-col items-center">
                    <p className="font-bold text-gray-900">{String(timeLeft.minutes).padStart(2, '0')}</p>
                    <p className="text-xs text-gray-900 mt-1">min</p>
                  </div>
                  <p className="font-bold text-gray-900 self-start">:</p>
                  <div className="flex flex-col items-center">
                    <p className="font-bold text-gray-900">{String(timeLeft.seconds).padStart(2, '0')}</p>
                    <p className="text-xs text-gray-900 mt-1">sec</p>
                  </div>
                </>
              ) : (
                /* Show DD:HH:MM format for more than 60 seconds remaining */
                <>
                  <div className="flex flex-col items-center">
                    <p className="font-bold text-gray-900">{String(timeLeft.days).padStart(2, '0')}</p>
                    <p className="text-xs text-gray-900 mt-1">days</p>
                  </div>
                  <p className="font-bold text-gray-900 self-start">:</p>
                  <div className="flex flex-col items-center">
                    <p className="font-bold text-gray-900">{String(timeLeft.hours).padStart(2, '0')}</p>
                    <p className="text-xs text-gray-900 mt-1">hrs</p>
                  </div>
                  <p className="font-bold text-gray-900 self-start">:</p>
                  <div className="flex flex-col items-center">
                    <p className="font-bold text-gray-900">{String(timeLeft.minutes).padStart(2, '0')}</p>
                    <p className="text-xs text-gray-900 mt-1">min</p>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
