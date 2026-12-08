import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { BookmarkIcon, FlagIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import PeopleAltOutlinedIcon from "@mui/icons-material/PeopleAltOutlined";
import ActivityRunning from "@/components/ui/activity-running";
import {
  fetchOpenHyperlogues,
  fetchInProgressHyperlogues,
  fetchPostedHyperlogues,
  fetchFollowingInProgressHyperlogues,
  fetchFollowingOpenHyperlogues,
  fetchFollowingPostedHyperlogues,
} from "@/app/lib/query/hyperlogue";
import { getTokens } from "@/app/lib/query/token";
import { HyperloguePageStage, HyperlogueStatus, HyperlogueCategory } from "@/app/lib/constants";
import clsx from "clsx";
import { Button } from "@/components/ui/button";
import { formatDate, stripMarkdown } from "@/app/lib/utils";
import EmptyState from "@/app/ui/hyperlogues/emptyState";
import HyperloguePayoutDisplay from "./PayoutDisplay";
import HyperlogueRowLink from "./HyperlogueRowLink";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../ui/table";
import { differenceInHours, differenceInDays } from "date-fns";
import { HyperlogueNavigationSource } from "@/app/lib/types/navigation";
import DeadlineButtonCell from "@/components/ui/deadline-button-cell";

export default async function ResponsiveTable({
  query = "",
  currentPage = 1,
  status,
  isFollowing = false,
  navigationSource,
}: {
  query?: string;
  currentPage?: number;
  status?: HyperloguePageStage;
  isFollowing?: boolean;
  navigationSource: HyperlogueNavigationSource;
}) {

  // Fetch all supported tokens to pass to PayoutDisplay components
  const tokens = await getTokens();

  let hyperlogues;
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

  if (!Array.isArray(hyperlogues)) {
    hyperlogues = [hyperlogues];
  }

  if (!hyperlogues?.length) {
    return (
      <div className="overflow-hidden">
        <EmptyState />
      </div>
    );
  }

  return (
    <div className="mt-8">
      <Table>

        {/* Desktop Table - Hidden on mobile */}
        {/* <div className="hidden md:block"> */}
        {/* <TableBody className="w-full border-collapse overflow-x-auto"> */}
        <TableHeader className="bg-white">
          <TableRow className="hover:bg-white">
            <TableHead className="p-4 border-b min-w-[56px] w-[64px]"></TableHead>
            <TableHead className="border-b border-gray-200 w-48">Initiator</TableHead>
            <TableHead className="p-4 border-b border-gray-200 min-w-[200px] max-w-[848px]">Inquest</TableHead>
            <TableHead className="p-4 border-b border-gray-200 w-32">Participants</TableHead>
            <TableHead className="p-4 border-b border-gray-200 w-48">Rewards</TableHead>
            <TableHead className="p-4 border-b border-gray-200 w-64">
              {status === HyperloguePageStage.IN_PROGRESS
                ? "Completion Deadline"
                : status === HyperloguePageStage.POSTED
                  ? "Date Completed"
                  : "Submission Deadline"}
            </TableHead>
            <TableHead className="p-4 w-14"></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {hyperlogues.map((inquest, index) => (
            <HyperlogueRowLink
              key={index}
              href={`/hyperlogues/${inquest.id}?source=${navigationSource}`}
              className="hover:bg-gray-50 cursor-pointer"
            >
                <TableCell className="p-4 hover:text-blank pointer-events-none border-b min-w-[56px] w-[56px] h-full">
                  <div className="flex items-center justify-center h-[60px]">
                    {/* @ts-ignore */}
                    {inquest.isBookmarked ? (
                      <Image
                        src="/assets/bookmark.svg"
                        alt="bookmark"
                        width={24}
                        height={24}
                        className="h-6 w-6 text-blank font-bold flex-shrink-0"
                      />
                    ) :
                      <div className="h-6 w-6 text-blank font-bold flex-shrink-0" />
                    }
                  </div>
                </TableCell>
                <TableCell className="border-b border-gray-200">
                  <Link
                    href={`/profile/${inquest.user.username || inquest.user.privyId
                      }`}
                  >
                    <div className="flex items-center space-x-4">
                      <Avatar className="h-10 w-10">
                        <AvatarImage
                          src={
                            inquest.user.profilePictureUrl ||
                            "/assets/default_profile.svg"
                          }
                          alt={inquest.user.username || "lee"}
                        />
                        <AvatarFallback>
                          {inquest.user.username}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <div className="font-medium">
                          {inquest.user.displayName || inquest.user.firstName || "Anonymous"}
                        </div>
                        <div className="text-sm text-gray-500">{`@${inquest.user.username || "Anonymous"}`}</div>
                      </div>
                    </div>
                  </Link>
                </TableCell>
                <TableCell className="pr-4 border-b">
                  <div className="max-w-full">
                    <div className="line-clamp-1 font-bold">{inquest.title}</div>
                    {inquest.description && (
                      <div className="text-sm text-gray-500 line-clamp-1">
                        {stripMarkdown(inquest.description)}
                      </div>
                    )}
                  </div>
                </TableCell>
                <TableCell className="p-4 border-b border-gray-200">
                  <div className="flex items-center space-x-2">
                    <PeopleAltOutlinedIcon className="h-6 w-6 text-blank font-bold" />
                    <span className="font-medium">
                      {inquest.participantCount}
                    </span>
                  </div>
                </TableCell>
                <TableCell className="p-4 border-b border-gray-200">
                  <HyperloguePayoutDisplay
                    hyperlogueId={inquest.id}
                    initialAmount={(inquest.payoutAmount ?? inquest.initiatorContribution ?? "0").toString()}
                    initialSymbol={(inquest.payoutTokenSymbol ?? "USDC").toString()}
                    tokens={tokens}
                    hyperlogueType={(inquest.hyperlogueType as HyperlogueCategory) || HyperlogueCategory.CROWDFUND}
                  />
                </TableCell>
                <TableCell className="p-4 border-b border-gray-200">
                  <DeadlineButtonCell
                    hyperlogue={inquest}
                    index={index}
                    status={status}
                    navigationSource={navigationSource}
                  />
                </TableCell>
                <TableCell className="p-4">
                  {inquest.isFlagged && (
                    <FlagIcon className="h-5 w-5 text-blank font-bold hover:text-blank pointer-events-none" />
                  )}
                </TableCell>
            </HyperlogueRowLink>
          ))}
        </TableBody>
        {/* </div> */}
      </Table>
    </div>
  )
}
