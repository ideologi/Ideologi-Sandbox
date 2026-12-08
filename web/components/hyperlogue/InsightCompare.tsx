"use client";
import React from "react";
import Link from "next/link";
import Jazzicon, { jsNumberForAddress } from "react-jazzicon";
import Image from "next/image";

interface Submission {
  id: string;
  title: string | null;
  description: string | null;
  mindshare: number | null;
  user: {
    privyId: string;
    username: string | null;
    profilePictureUrl: string | null;
    firstName: string | null;
    lastName: string | null;
    displayName: string | null;
  };
}

interface EvaluationPair {
  id: string;
  hyperlogueId: string;
  submissionId1: string;
  submissionId2: string;
  isEvaluated: boolean | null;
  evaluatorId: string | null;
  // evaluatedBy field removed - evaluation data now in evaluations table
  createdAt: string;
  submission1: Submission;
  submission2: Submission;
}

interface InsightCompareProps {
  evaluationPairs: EvaluationPair[];
  hyperlogueId: string;
}

const InsightCompare = ({ evaluationPairs, hyperlogueId }: InsightCompareProps) => {
  const getUserDisplayName = (user: Submission['user']) => {
    if (user.displayName) return user.displayName;
    if (user.firstName && user.lastName) return `${user.firstName} ${user.lastName}`;
    if (user.firstName) return user.firstName;
    if (user.username) return user.username;
    return "Anonymous User";
  };

  return (
    <div className="mt-8 space-y-4">
      {evaluationPairs.map((pair) => (
        <div
          key={pair.id}
          className="flex items-stretch bg-white rounded-lg border border-gray-200 relative"
        >
          {/* Left side */}
          <Link
            href={`/hyperlogues/${hyperlogueId}/insight/details?submissionId=${pair.submission1.id}`}
            className="flex-1 block w-full h-full"
          >
            <div className="flex items-center p-4 rounded-l-lg transition-colors duration-200 hover:bg-gray-50 border-r-2 h-full">
              {/* Score section */}
              <div className="text-center mr-8">
                <div className="text-5xl font-bold text-gray-800">
                  {pair.submission1.mindshare || 0}
                </div>
                <div className="text-sm text-gray-500 mt-1">Mindshares</div>
              </div>

              {/* Icon section */}
              <div className="mr-8 w-[84px] h-[84px] flex items-center justify-center flex-shrink-0">
                <Link href={`/profile/${pair.submission1.user.username}`}>
                  <Image
                    src={pair.submission1.user.profilePictureUrl || "/assets/default_profile.svg"}
                    alt={getUserDisplayName(pair.submission1.user)}
                    width={84}
                    height={84}
                    className="rounded-full w-[84px] h-[84px] object-cover"
                  />
                </Link>
              </div>

              {/* Text content */}
              <div className="flex-1 min-w-0 pr-3">
                <div className="font-semibold text-xl text-gray-900 mb-2 hover:text-indigo-600 transition-colors line-clamp-1">
                  {pair.submission1.title || "Untitled Submission"}
                </div>
                <div className="text-sm text-gray-600 pr-4 line-clamp-2">
                  {pair.submission1.description || "No description available"}
                </div>
              </div>
            </div>
          </Link>

          {/* VS Badge */}
          <div className="relative z-10 flex items-center">
            <div className="absolute left-1/2 transform -translate-x-1/2">
              <div className="w-14 h-14 rounded-full bg-black flex items-center justify-center shadow-lg">
                <span className="text-white text-2xl font-bold italic">VS</span>
              </div>
            </div>
          </div>

          {/* Right side */}
          <Link
            href={`/hyperlogues/${hyperlogueId}/insight/details?submissionId=${pair.submission2.id}`}
            className="flex-1 block w-full h-full"
          >
            <div className="flex items-center justify-end p-4 rounded-r-lg transition-colors duration-200 hover:bg-gray-50 h-full">
              {/* Text content */}
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-xl text-gray-900 mb-2 text-right hover:text-indigo-600 transition-colors line-clamp-1">
                  {pair.submission2.title || "Untitled Submission"}
                </div>
                <div className="text-sm text-gray-600 pl-4 text-right line-clamp-2">
                  {pair.submission2.description || "No description available"}
                </div>
              </div>

              {/* Icon section */}
              <div className="ml-8 w-[84px] h-[84px] flex items-center justify-center flex-shrink-0">
                <Link href={`/profile/${pair.submission2.user.username}`}>
                  <Image
                    src={pair.submission2.user.profilePictureUrl || "/assets/default_profile.svg"}
                    alt={getUserDisplayName(pair.submission2.user)}
                    width={84}
                    height={84}
                    className="rounded-full w-[84px] h-[84px] object-cover"
                  />
                </Link>
              </div>

              {/* Score section */}
              <div className="text-center ml-8">
                <div className="text-5xl font-bold text-gray-800">
                  {pair.submission2.mindshare || 0}
                </div>
                <div className="text-sm text-gray-500 mt-1">Mindshares</div>
              </div>
            </div>
          </Link>
        </div>
      ))}

      {evaluationPairs.length === 0 && (
        <div className="text-center py-10 text-gray-500">
          No evaluation pairs found for this hyperlogue.
        </div>
      )}
    </div>
  );
};

export default InsightCompare;
