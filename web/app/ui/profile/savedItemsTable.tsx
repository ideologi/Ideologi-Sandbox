import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { BookmarkIcon, FlagIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import PeopleAltOutlinedIcon from "@mui/icons-material/PeopleAltOutlined";
import ActivityRunning from "@/components/ui/activity-running";
import { formatDuration, formatCustomDate } from "@/app/lib/dateHelpers";
import { HyperloguePageStage } from "@/app/lib/constants";
import clsx from "clsx";
import AvTimerSharpIcon from "@mui/icons-material/AvTimerSharp";
import { SupportedToken } from "@/db/schema";
import { formatUnits } from "viem";

export default function SavedItemsTable({
  data,
  currentPage,
  tokens
}: {
  data: string;
  currentPage: number;
  tokens: SupportedToken[];
}) {
  let bookmarks = [];

  try {
    const parsedData = JSON.parse(data);
    if (Array.isArray(parsedData)) {
      bookmarks = parsedData;
    }
  } catch (e) {
    console.error("Error parsing saved items data:", e);
  }

  const formatTokenAmount = (amount: string | number | null | undefined, tokenSymbol: string | null | undefined) => {
    if (!amount || amount === '0') return '0';

    // Find the token to get decimals
    const token = tokens.find(t =>
      t.symbol === tokenSymbol ||
      t.id.toLowerCase() === tokenSymbol?.toLowerCase()
    );

    const decimals = token?.decimals || 18; // Default to 18 decimals if token not found

    try {
      // Convert wei to readable format
      const formatted = formatUnits(BigInt(amount.toString()), decimals);
      // Parse and format with commas, limit to 6 decimal places max
      const num = parseFloat(formatted);
      return num.toLocaleString(undefined, {
        minimumFractionDigits: 0,
        maximumFractionDigits: 6
      });
    } catch (error) {
      console.error('Error formatting token amount:', error);
      return '0';
    }
  };

  return (
    <div className="mt-8">
      {/* Desktop Table - Hidden on mobile */}
      <div className="hidden md:block">
        <table className="w-full border-collapse overflow-x-auto">
          <thead className="sticky top-0 bg-white z-50">
            <tr className="text-left text-xs font-medium text-ideologiTertiaryGray">
              <th className="p-4 border-b"></th>
              <th className="p-4 border-b border-gray-200 w-[16%] pl-4">Creator</th>
              <th className="p-4 border-b border-gray-200 w-[40%]">Title</th>
              <th className="p-4 border-b border-gray-200">Participants</th>
              <th className="p-4 border-b border-gray-200">Rewards</th>
              <th className="p-4 border-b border-gray-200">Date</th>
              <th className="p-4"></th>
            </tr>
          </thead>
          <tbody>
            {bookmarks.map((bookmark: any, index: number) => {
              const isInsight = bookmark.type === 'insight';
              const linkHref = isInsight
                ? `/hyperlogues/${bookmark.hyperlogue?.id}/insight/details?submissionId=${bookmark.id}`
                : bookmark.status === HyperloguePageStage.IN_PROGRESS
                  ? `/hyperlogues/in-progress`
                  : bookmark.status === HyperloguePageStage.POSTED
                    ? `/hyperlogues/${bookmark.id}/posted/`
                    : `/hyperlogues/${bookmark.id}`;

              return (
                <Link
                  href={linkHref}
                  className=""
                  legacyBehavior
                  key={`${bookmark.type}-${bookmark.id}`}
                >
                  <tr className="hover:bg-gray-50 cursor-pointer">
                    <td className="p-4 hover:text-blank pointer-events-none max-w-6 border-b pl-6 pr-6">
                      <BookmarkIcon className="h-6 w-6 text-ideologiPrimary font-bold" />
                    </td>
                    <td className="p-4 border-b border-gray-200">
                      <Link
                        href={`/profile/${bookmark.user?.username || bookmark.user?.privyId || ''}`}
                      >
                        <div className="flex items-center space-x-4">
                          <Avatar className="h-10 w-10">
                            <AvatarImage
                              src={
                                bookmark.user?.profilePictureUrl ||
                                "/assets/default_profile.svg"
                              }
                              alt={bookmark.user?.username || "User"}
                            />
                            <AvatarFallback>
                              {bookmark.user?.username || "User"}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <div className="font-medium">
                              {bookmark.user?.firstName || bookmark.user?.displayName || "User"}
                            </div>
                            <div className="text-sm text-gray-500">{`@${bookmark.user?.username || "unknown"}`}</div>
                          </div>
                        </div>
                      </Link>
                    </td>
                    <td className="p-4 text-sm font-bold border-b border-gray-200">
                      <div>
                        {bookmark.title}
                        {isInsight && bookmark.description && (
                          <p className="text-xs text-gray-500 mt-1 font-normal line-clamp-2">
                            {bookmark.description.length > 100
                              ? `${bookmark.description.substring(0, 100)}...`
                              : bookmark.description
                            }
                          </p>
                        )}
                      </div>
                    </td>
                    <td className="p-4 border-b border-gray-200">
                      <div className="flex items-center space-x-2">
                        <PeopleAltOutlinedIcon className="h-6 w-6 text-blank font-bold" />
                        <span className="font-medium">
                          {isInsight ? '-' : (bookmark.participantCount || 0)}
                        </span>
                      </div>
                    </td>
                    <td className="p-4 border-b border-gray-200">
                      <div className="flex items-center space-x-2">
                        <Image
                          src="/placeholder.png"
                          alt={isInsight ? bookmark.hyperlogue?.payoutTokenSymbol : bookmark.payoutTokenSymbol || "USDC"}
                          width={20}
                          height={20}
                        />
                        <span className="font-[400]">
                          {isInsight
                            ? `${formatTokenAmount(bookmark.rewardAmount, bookmark.hyperlogue?.payoutTokenSymbol)} ${tokens.find(token => token.symbol === bookmark.hyperlogue?.payoutTokenSymbol)?.symbol || bookmark.hyperlogue?.payoutTokenSymbol || 'USDC'}`
                            : `${formatTokenAmount(bookmark.payoutAmount, bookmark.payoutTokenSymbol)} ${tokens.find(token => token.symbol === bookmark.payoutTokenSymbol || token.id.toLowerCase() === bookmark.payoutTokenSymbol?.toLowerCase())?.symbol || bookmark.payoutTokenSymbol || 'USDC'}`
                          }
                        </span>
                      </div>
                    </td>
                    <td className="p-4 border-b border-gray-200">
                      <div className="flex items-center space-x-2">
                        <ActivityRunning
                          color={
                            index === 0
                              ? "rgb(239 68 68)"
                              : index === 1
                                ? "rgb(234 179 8)"
                                : "black"
                          }
                          className="h-5 w-5"
                        />
                        <span
                          className={clsx("font-medium", {
                            "text-red-500": index === 0,
                            "text-yellow-500": index === 1,
                          })}
                        >
                          {isInsight
                            ? (bookmark.bookmarkedAt ? formatCustomDate(bookmark.bookmarkedAt) : formatCustomDate(bookmark.createdAt))
                            : bookmark.status === HyperloguePageStage.POSTED
                              ? formatCustomDate(bookmark.submissionDeadline ?? "")
                              : bookmark.status === HyperloguePageStage.IN_PROGRESS
                                ? formatDuration(bookmark.evaluationCompletionDate ?? "")
                                : formatDuration(bookmark.submissionDeadline ?? "")
                          }
                        </span>
                      </div>
                    </td>
                    <td className="p-4">
                      {/* No flag icon for saved items */}
                    </td>
                  </tr>
                </Link>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile Cards - Shown only on mobile */}
      <div className="flex flex-col md:hidden space-y-4">
        {bookmarks.map((bookmark: any, index: number) => {
          const isInsight = bookmark.type === 'insight';
          const linkHref = isInsight
            ? `/hyperlogues/${bookmark.hyperlogue?.id}/insight/details?submissionId=${bookmark.id}`
            : bookmark.status === HyperloguePageStage.IN_PROGRESS
              ? `/hyperlogues/in-progress`
              : bookmark.status === HyperloguePageStage.POSTED
                ? `/hyperlogues/${bookmark.id}/posted/`
                : `/hyperlogues/${bookmark.id}`;

          return (
            <Link href={linkHref} key={`${bookmark.type}-${bookmark.id}`}>
              <div className="bg-white p-4 rounded-lg border border-gray-200 shadow-sm transition-shadow hover:shadow-md">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center space-x-3">
                    <Avatar className="h-10 w-10">
                      <AvatarImage
                        src={
                          bookmark.user?.profilePictureUrl || "/assets/default_profile.svg"
                        }
                        alt={bookmark.user?.username || "User"}
                      />
                      <AvatarFallback>{bookmark.user?.username || "User"}</AvatarFallback>
                    </Avatar>
                    <div>
                      <div className="font-medium">{bookmark.user?.firstName || bookmark.user?.displayName || "User"}</div>
                      <div className="text-sm text-gray-500">{`@${bookmark.user?.username || "unknown"}`}</div>
                    </div>
                  </div>
                  <BookmarkIcon className="h-6 w-6 text-ideologiPrimary" />
                </div>

                <h3 className="font-bold text-lg mb-4">
                  {bookmark.title}
                  {isInsight && bookmark.description && (
                    <p className="text-sm text-gray-500 mt-2 font-normal">
                      {bookmark.description.length > 150
                        ? `${bookmark.description.substring(0, 150)}...`
                        : bookmark.description
                      }
                    </p>
                  )}
                </h3>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <PeopleAltOutlinedIcon className="h-5 w-5 text-blank" />
                      <span className="text-sm">
                        {isInsight ? '-' : `${bookmark.participantCount} participants`}
                      </span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Image
                        src="/placeholder.png"
                        alt={isInsight ? bookmark.hyperlogue?.payoutTokenSymbol : bookmark.payoutTokenSymbol || "USDC"}
                        width={16}
                        height={16}
                      />
                      <span className="text-sm">
                        {isInsight
                          ? `${formatTokenAmount(bookmark.rewardAmount, bookmark.hyperlogue?.payoutTokenSymbol)} ${bookmark.hyperlogue?.payoutTokenSymbol || 'USDC'}`
                          : `${formatTokenAmount(bookmark.payoutAmount, bookmark.payoutTokenSymbol)} ${bookmark.payoutTokenSymbol || 'USDC'}`
                        }
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <AvTimerSharpIcon
                        className={clsx("h-6 w-6", {
                          "text-red-500": index === 0,
                          "text-yellow-500": index === 1,
                        })}
                      />
                      <span
                        className={clsx("text-sm", {
                          "text-red-500": index === 0,
                          "text-yellow-500": index === 1,
                        })}
                      >
                        {isInsight
                          ? (bookmark.bookmarkedAt ? formatCustomDate(bookmark.bookmarkedAt) : formatCustomDate(bookmark.createdAt))
                          : bookmark.status === HyperloguePageStage.POSTED
                            ? formatCustomDate(bookmark.submissionDeadline ?? "")
                            : bookmark.status === HyperloguePageStage.IN_PROGRESS
                              ? formatDuration(bookmark.evaluationCompletionDate ?? "")
                              : formatDuration(bookmark.submissionDeadline ?? "")
                        }
                      </span>
                    </div>
                    <div className="w-5"></div> {/* Empty space for alignment */}
                  </div>
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      {bookmarks.length === 0 && (
        <div className="text-center py-8">
          <p className="text-gray-500">No saved items found.</p>
        </div>
      )}
    </div>
  );
}
