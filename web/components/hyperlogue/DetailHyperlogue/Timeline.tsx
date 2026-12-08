"use client";
import React from "react";
import { formatToFullDate, formatToTime } from "@/app/lib/dateHelpers";

interface TimelineProps {
  submissionDeadline?: string;
  evaluationStartDate?: string;
  evaluationCompletionDate?: string;
  insightPublishingDate?: string;
  tokenRedemptionDate?: string;
  showTokenRedemption?: boolean;
}

const Timeline: React.FC<TimelineProps> = ({
  submissionDeadline,
  evaluationStartDate,
  evaluationCompletionDate,
  insightPublishingDate,
  tokenRedemptionDate,
  showTokenRedemption = false,
}) => {
  return (
    <section className="space-y-6">
      <h2 className="text-2xl font-semibold">Schedule</h2>
      <div className="flex">
        <div className="w-48">
          <div className="flex flex-col space-y-6">
            <div className="h-[60px] flex flex-col justify-center">
              <p className="text-gray-500 text-sm">{formatToFullDate(submissionDeadline ?? "")}</p>
              <p className="font-bold text-lg">{formatToTime(submissionDeadline ?? "")}</p>
            </div>
            <div className="h-[60px] flex flex-col justify-center">
              <p className="text-gray-500 text-sm">{formatToFullDate(evaluationStartDate ?? "")}</p>
              <p className="font-bold text-lg">{formatToTime(evaluationStartDate ?? "")}</p>
            </div>
            <div className="h-[60px] flex flex-col justify-center">
              <p className="text-gray-500 text-sm">{formatToFullDate(evaluationCompletionDate ?? "")}</p>
              <p className="font-bold text-lg">{formatToTime(evaluationCompletionDate ?? "")}</p>
            </div>
            <div className="h-[60px] flex flex-col justify-center">
              <p className="text-gray-500 text-sm">{formatToFullDate(insightPublishingDate ?? "")}</p>
              <p className="font-bold text-lg">{formatToTime(insightPublishingDate ?? "")}</p>
            </div>
            {showTokenRedemption && (
              <div className="h-[60px] flex flex-col justify-center">
                <p className="text-gray-500 text-sm">{formatToFullDate(tokenRedemptionDate ?? "")}</p>
                <p className="font-bold text-lg">{formatToTime(tokenRedemptionDate ?? "")}</p>
              </div>
            )}
          </div>
        </div>
        <div className="w-px bg-gray-300 mx-6"></div>
        <div className="flex-1">
          <div className="flex flex-col space-y-6">
            <div className="h-[60px] flex items-center">
              <p className="font-semibold text-xl">Submission Deadline</p>
            </div>
            <div className="h-[60px] flex items-center">
              <p className="font-semibold text-xl">Start of Evaluation</p>
            </div>
            <div className="h-[60px] flex items-center">
              <p className="font-semibold text-xl">Evaluation Completion</p>
            </div>
            <div className="h-[60px] flex items-center">
              <p className="font-semibold text-xl">Final Results</p>
            </div>
            {showTokenRedemption && (
              <div className="h-[60px] flex items-center">
                <p className="font-semibold text-xl">Token Redemption</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

export default Timeline;
