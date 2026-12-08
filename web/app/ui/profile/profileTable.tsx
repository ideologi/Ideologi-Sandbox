import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { BookmarkIcon, FlagIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import PeopleAltOutlinedIcon from "@mui/icons-material/PeopleAltOutlined";
import ActivityRunning from "@/components/ui/activity-running";
import { formatDuration, formatCustomDate } from "@/app/lib/dateHelpers";
import {
  fetchOpenHyperlogues,
  fetchInProgressHyperlogues,
  fetchPostedHyperlogues,
  fetchFollowingInProgressHyperlogues,
  fetchFollowingOpenHyperlogues,
  fetchFollowingPostedHyperlogues,
} from "@/app/lib/query/hyperlogue";
import { HyperlogueCategory, HyperloguePageStage } from "@/app/lib/constants";
import clsx from "clsx";
import AvTimerSharpIcon from "@mui/icons-material/AvTimerSharp";
import HyperloguePayoutDisplay from "@/components/hyperlogue/PayoutDisplay";
import { getTokens } from "@/app/lib/query/token";
import { differenceInHours, differenceInDays } from "date-fns";

import { HyperlogueNavigationSource } from "@/app/lib/types/navigation";

export default async function ProfileTable({
  query,
  currentPage,
  status,
  isFollowing = false,
  navigationSource,
  userId
}: {
  query: string;
  currentPage: number;
  status?: HyperloguePageStage;
  isFollowing?: boolean;
  navigationSource: HyperlogueNavigationSource;
  userId: string;
}) {
  let hyperlogues = [];

  const tokens = await getTokens();

  // Function to determine deadline color based on time remaining
  const getDeadlineColor = (deadline: Date) => {
    const currentTime = new Date();
    const hoursRemaining = differenceInHours(deadline, currentTime);
    const daysRemaining = differenceInDays(deadline, currentTime);

    // If deadline has passed (negative values), show red
    if (hoursRemaining < 0) {
      return { color: "black", textColor: "text-black" }; // Red - expired
    } else if (hoursRemaining <= 1) {
      return { color: "rgb(239 68 68)", textColor: "text-red-500" }; // Red - 1hr remaining
    } else if (daysRemaining <= 1) {
      return { color: "rgb(234 179 8)", textColor: "text-yellow-500" }; // Yellow - 1 day remaining
    } else {
      return { color: "black", textColor: "text-black" }; // Black - else
    }
  };

  // Get the appropriate deadline based on status
  const getRelevantDeadline = (inquest: any) => {
    if (status === HyperloguePageStage.POSTED) {
      return new Date(inquest.insightPublishingDate ?? "");
    } else if (status === HyperloguePageStage.IN_PROGRESS) {
      return new Date(inquest.evaluationCompletionDate ?? "");
    } else {
      return new Date(inquest.submissionDeadline ?? "");
    }
  };

  try {
    const parsedData = JSON.parse(query);
    if (Array.isArray(parsedData)) {
      hyperlogues = parsedData;
    }
  } catch (e) {
    switch (status) {
      case HyperloguePageStage.IN_PROGRESS:
        hyperlogues = isFollowing
          ? await fetchFollowingInProgressHyperlogues(query, currentPage)
          : await fetchInProgressHyperlogues(query, currentPage);
        break;
      case HyperloguePageStage.POSTED:
        hyperlogues = isFollowing
          ? await fetchFollowingPostedHyperlogues(query, currentPage)
          : await fetchPostedHyperlogues(query, currentPage);
        break;
      default:
        hyperlogues = isFollowing
          ? await fetchFollowingOpenHyperlogues(query, currentPage)
          : await fetchOpenHyperlogues(query, currentPage);
    }
  }

  return (
    <div className="mt-8">
      {/* Desktop Table - Hidden on mobile */}
      <div className="hidden md:block">
        <table className="w-full border-collapse overflow-x-auto">
          <thead className="sticky top-0 bg-white z-40">
            <tr className="text-left text-xs font-medium text-ideologiTertiaryGray">
              <th className="p-4 border-b"></th>
              <th className="p-4 border-b border-gray-200 w-[16%]">Initiator</th>
              <th className="p-4 border-b border-gray-200 w-[40%]">Inquest</th>
              <th className="p-4 border-b border-gray-200">Participants</th>
              <th className="p-4 border-b border-gray-200">Rewards</th>
              <th className="p-4 border-b border-gray-200">
                {status === HyperloguePageStage.IN_PROGRESS
                  ? "Deadline"
                  : status === HyperloguePageStage.POSTED
                    ? "Date Completed"
                    : "Deadline"}
              </th>
              <th className="p-4"></th>
            </tr>
          </thead>
          <tbody>
            {hyperlogues.map((inquest, index) => (
              <Link
                href={
                  status === HyperloguePageStage.IN_PROGRESS
                    ? `/hyperlogues/in-progress?source=${navigationSource}`
                    : status === HyperloguePageStage.POSTED
                      ? `/hyperlogues/${inquest.id}/posted?source=${navigationSource}&profileId=${userId}`
                      : `/hyperlogues/${inquest.id}?source=${navigationSource}&profileId=${userId}`
                }
                className=""
                legacyBehavior
                key={index}
              >
                <tr className="hover:bg-gray-50 cursor-pointer">
                  <td className="p-4 hover:text-blank pointer-events-none max-w-6 border-b pl-4">
                    {/* <BookmarkIcon className="h-6 w-6 text-blank font-bold" /> */}
                  </td>
                  <td className="p-4 border-b border-gray-200">
                    <Link
                      href={`/profile/${inquest.user?.username || inquest.user?.privyId || 'Anonymous'}`}
                    >
                      <div className="flex items-center space-x-4">
                        <Avatar className="h-10 w-10">
                          <AvatarImage
                            src={
                              inquest.user?.profilePictureUrl ||
                              "/assets/default_profile.svg"
                            }
                            alt={inquest.user?.username || "Anonymous"}
                          />
                          <AvatarFallback>
                            {inquest.user?.username || inquest.user?.privyId || 'Anonymous'}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <div className="font-medium">
                            {inquest.user?.displayName || "Anonymous"}
                          </div>
                          <div className="text-sm text-gray-500">{`@${inquest.user?.username || "Anonymous"}`}</div>
                        </div>
                      </div>
                    </Link>
                  </td>
                  <td className="p-4 text-sm font-bold border-b border-gray-200">
                    {inquest.title}
                  </td>
                  <td className="p-4 border-b border-gray-200">
                    <div className="flex items-center space-x-2">
                      <PeopleAltOutlinedIcon className="h-6 w-6 text-blank font-bold" />
                      <span className="font-medium">
                        {inquest.participantCount}
                      </span>
                    </div>
                  </td>
                  <td className="p-4 border-b border-gray-200">
                    <div className="flex items-center space-x-2">
                      <HyperloguePayoutDisplay
                        hyperlogueId={inquest.id}
                        initialAmount={(inquest.payoutAmount ?? inquest.initiatorContribution ?? "0").toString()}
                        initialSymbol={(inquest.payoutTokenSymbol ?? "USDC").toString()}
                        tokens={tokens}
                        hyperlogueType={(inquest.hyperlogueType as HyperlogueCategory) || HyperlogueCategory.CROWDFUND}
                      /></div>
                  </td>
                  <td className="p-4 border-b border-gray-200">
                    {(() => {
                      const relevantDeadline = getRelevantDeadline(inquest);
                      const { color, textColor } = status === HyperloguePageStage.POSTED
                        ? { color: "black", textColor: "text-black" }
                        : getDeadlineColor(relevantDeadline);

                      return (
                        <div className="flex items-center space-x-2">
                          <ActivityRunning
                            color={color}
                            className="h-5 w-5"
                          />
                          <span
                            className={clsx("font-medium", textColor)}
                          >
                            {status === HyperloguePageStage.POSTED
                              ? formatCustomDate(inquest.submissionDeadline ?? "")
                              : status === HyperloguePageStage.IN_PROGRESS
                                ? formatDuration(
                                  inquest.evaluationCompletionDate ?? ""
                                )
                                : formatDuration(inquest.submissionDeadline ?? "")}
                          </span>
                        </div>
                      );
                    })()}
                  </td>
                  <td className="p-4">
                    {/* <FlagIcon className="h-5 w-5 text-blank font-bold hover:text-blank pointer-events-none" /> */}
                  </td>
                </tr>
              </Link>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile Cards - Shown only on mobile */}
      <div className="flex flex-col md:hidden space-y-4">
        {hyperlogues.map((inquest, index) => (
          <Link
            href={
              status === HyperloguePageStage.IN_PROGRESS
                ? `/hyperlogues/in-progress?source=${navigationSource}`
                : status === HyperloguePageStage.POSTED
                  ? `/hyperlogues/${inquest.id}/posted/?source=${navigationSource}&profileId=${userId}`
                  : `/hyperlogues/${inquest.id}?source=${navigationSource}&profileId=${userId}`
            }
            key={index}
          >
            <div className="bg-white p-4 rounded-lg border border-gray-200 shadow-sm transition-shadow hover:shadow-md">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center space-x-3">
                  <Avatar className="h-10 w-10">
                    <AvatarImage
                      src={
                        inquest.user?.profilePictureUrl || "/assets/default_profile.svg"
                      }
                      alt={inquest.user?.username || "lee"}
                    />
                    <AvatarFallback>{inquest.user?.username || "User"}</AvatarFallback>
                  </Avatar>
                  <div>
                    <div className="font-medium">{inquest.user?.firstName || "User"}</div>
                    <div className="text-sm text-gray-500">{`@${inquest.user?.username || "unknown"}`}</div>
                  </div>
                </div>
                <BookmarkIcon className="h-6 w-6 text-blank" />
              </div>

              <h3 className="font-bold text-lg mb-4">{inquest.title}</h3>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <PeopleAltOutlinedIcon className="h-5 w-5 text-blank" />
                    <span className="text-sm">
                      {inquest.participantCount} participants1
                    </span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <HyperloguePayoutDisplay
                      hyperlogueId={inquest.id}
                      initialAmount={(inquest.payoutAmount ?? inquest.initiatorContribution ?? "0").toString()}
                      initialSymbol={(inquest.payoutTokenSymbol ?? "USDC").toString()}
                      tokens={tokens}
                      hyperlogueType={(inquest.hyperlogueType as HyperlogueCategory) || HyperlogueCategory.CROWDFUND}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  {(() => {
                    const relevantDeadline = getRelevantDeadline(inquest);
                    const { color, textColor } = status === HyperloguePageStage.POSTED
                      ? { color: "black", textColor: "text-black" }
                      : getDeadlineColor(relevantDeadline);

                    return (
                      <div className="flex items-center space-x-2">
                        <AvTimerSharpIcon
                          className={clsx("h-6 w-6", textColor)}
                        />
                        <span
                          className={clsx("text-sm", textColor)}
                        >
                          {status === HyperloguePageStage.POSTED
                            ? formatCustomDate(inquest.submissionDeadline ?? "")
                            : status === HyperloguePageStage.IN_PROGRESS
                              ? formatDuration(
                                inquest.evaluationCompletionDate ?? ""
                              )
                              : formatDuration(inquest.submissionDeadline ?? "")}
                        </span>
                      </div>
                    );
                  })()}
                  <FlagIcon className="h-5 w-5 text-blank" />
                </div>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
