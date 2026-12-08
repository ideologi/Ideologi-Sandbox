import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { FlagIcon } from "lucide-react";
import clsx from "clsx";
import PeopleAltOutlinedIcon from "@mui/icons-material/PeopleAltOutlined";
import ActivityRunning from "@/components/ui/activity-running";
import { HyperlogueCategory, HyperloguePageStage, HyperlogueStatus } from "@/app/lib/constants";
import EmptyState from "./emptyState";
import Image from "next/image";
import { formatDate, stripMarkdown } from "@/app/lib/utils";
import { getTokens } from "@/app/lib/query/token";
import HyperloguePayoutDisplay from "@/components/hyperlogue/PayoutDisplay";
import { HyperlogueNavigationSource } from "@/app/lib/types/navigation";
import { differenceInHours, differenceInDays } from "date-fns";
import DeadlineButtonCell from "@/components/ui/deadline-button-cell";


const HyperlogueTable = async ({
  hyperlogues,
  status,
  navigationSource,
}: {
  hyperlogues: any[];
  status?: HyperloguePageStage;
  navigationSource: HyperlogueNavigationSource;
}) => {
  const tokens = await getTokens();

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
        <TableHeader className="bg-white">
          <TableRow className="hover:bg-white">
            <TableHead className="pl-4 border-b min-w-[56px] w-[64px]"></TableHead>
            <TableHead className="w-48 border-b text-xs font-medium text-ideologiTertiaryGray">
              Initiator
            </TableHead>
            <TableHead className="min-w-[200px] border-b text-xs font-medium text-ideologiTertiaryGray">
              Inquest
            </TableHead>
            <TableHead className="w-32 border-b text-xs font-medium text-ideologiTertiaryGray">
              Participants
            </TableHead>
            <TableHead className="w-48 border-b text-xs font-medium text-ideologiTertiaryGray">
              Rewards
            </TableHead>
            <TableHead className="w-64 border-b text-xs font-medium text-ideologiTertiaryGray">
              Final Results
            </TableHead>
            <TableHead className="p-4 min-w-[56px] w-[64px]"></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {hyperlogues.map((hyperlogue, index) => (
            <Link
              href={`/hyperlogues/${hyperlogue.id}?source=${navigationSource}`}
              className=""
              legacyBehavior
              key={index}
            >
              <TableRow key={index} className="hover:bg-gray-50 cursor-pointer">
                <TableCell className="pl-4 hover:text-blank pointer-events-none border-b min-w-[56px] w-[56px] h-full">
                  <div className="flex items-center justify-center h-[60px]">
                    {hyperlogue.isBookmarked ? (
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
                <TableCell className="py-4 pr-4 border-b">
                  <Link
                    href={`/profile/${hyperlogue.user.username || hyperlogue.user.privyId
                      }`}
                  >
                    <div className="flex items-center space-x-4">
                      <Avatar className="h-10 w-10">
                        <AvatarImage
                          src={
                            hyperlogue.user.profilePictureUrl ||
                            "/assets/default_profile.svg"
                          }
                          alt={hyperlogue.user.username || ""}
                        />
                        <AvatarFallback>
                          {hyperlogue.user.username?.charAt(0) || "?"}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <div className="font-medium">
                          {hyperlogue.user.displayName || hyperlogue.user.firstName || "Anonymous"}
                        </div>
                        <div className="text-sm text-gray-500">
                          {hyperlogue.user.username
                            ? `@${hyperlogue.user.username}`
                            : ""}
                        </div>
                      </div>
                    </div>
                  </Link>
                </TableCell>
                <TableCell className="pr-4 border-b">
                  <div className="max-w-full">
                    <div className="line-clamp-1 font-bold">{hyperlogue.title}</div>
                    {hyperlogue.description && (
                      <div className="text-sm text-gray-500 line-clamp-1">
                        {stripMarkdown(hyperlogue.description)}
                      </div>
                    )}
                  </div>
                </TableCell>
                <TableCell className="pr-4 border-b">
                  <div className="flex items-center space-x-2">
                    <PeopleAltOutlinedIcon className="h-6 w-6 text-blank font-bold" />
                    <span className="font-medium">
                      {hyperlogue.participantCount || 0}
                    </span>
                  </div>
                </TableCell>
                <TableCell className="pr-4 border-b">
                  <HyperloguePayoutDisplay
                    hyperlogueId={hyperlogue.id}
                    initialAmount={(hyperlogue.payoutAmount ?? "0").toString()}
                    initialSymbol={(hyperlogue.payoutTokenSymbol ?? "USDC").toString()}
                    tokens={tokens}
                    hyperlogueType={(hyperlogue.hyperlogueType as HyperlogueCategory) || HyperlogueCategory.CROWDFUND}
                  />
                </TableCell>
                <TableCell className="pr-4 border-b">
                  <DeadlineButtonCell
                    hyperlogue={hyperlogue}
                    index={index}
                    status={status}
                    navigationSource={navigationSource}
                  />
                </TableCell>
                <TableCell className="pr-4 pl-4">
                  {hyperlogue.isFlagged && (
                    <FlagIcon className="h-5 w-5 text-blank font-bold hover:text-blank pointer-events-none" />
                  )}
                </TableCell>
              </TableRow>
            </Link>
          ))}
        </TableBody>
      </Table>
    </div>
  );
};

export default HyperlogueTable;
