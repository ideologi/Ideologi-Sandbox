"use client";

import React from "react";
import { Button } from "@/components/ui/button";
import { Share2, Bookmark, FlagIcon } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { SupportedToken } from "@/db/schema";
import { formatTokenAmountWithSymbol } from "@/app/lib/utils";
import { HyperlogueCategory } from "@/app/lib/constants";

interface StatsBarProps {
  hyperlogue: any;
  hyperlogueType: string;
  isPayoutLoading: boolean;
  payoutAmount?: string;
  payoutToken?: string;
  tokens: SupportedToken[];
  isBookmarked: boolean;
  isBookmarkLoading: boolean;
  isFlagged: boolean;
  handleBookmarkToggle: () => void;
  onShare: () => void;
  onFlag: () => void;
}

const StatsBar: React.FC<StatsBarProps> = ({
  hyperlogue,
  hyperlogueType,
  isPayoutLoading,
  payoutAmount,
  payoutToken,
  tokens,
  isBookmarked,
  isBookmarkLoading,
  isFlagged,
  handleBookmarkToggle,
  onShare,
  onFlag,
}) => {
  return (
    <div className="flex items-center justify-between py-2 border-y border-gray-200 font-semibold">
      <div className="flex gap-8">
        <div>
          <span className="font-bold">{hyperlogue?.participantCount}</span>
          <span className="ml-2">Participants</span>
        </div>
        <div>
          <span className="font-bold">
            {hyperlogueType === HyperlogueCategory.FREE ? (
              "Free Participation"
            ) : isPayoutLoading ? (
              <div className="flex gap-2 items-center">
                <Skeleton className="h-5 w-16 rounded-md" />
                <Skeleton className="h-5 w-10 rounded-md" />
              </div>
            ) : (
              <>
                {formatTokenAmountWithSymbol(payoutAmount || "0", payoutToken || "", tokens)}
              </>
            )}
          </span>
        </div>
      </div>
      <div className="flex gap-2 items-center">
        <Button
          variant="outline"
          size="icon"
          className="rounded-full border-black"
          onClick={handleBookmarkToggle}
          disabled={isBookmarkLoading}
        >
          {isBookmarked ?
            <Bookmark className="h-4 w-4 text-black fill-black" /> :
            <Bookmark className="h-4 w-4" />
          }
        </Button>
        <Button
          variant="outline"
          size="icon"
          className="rounded-full border-black"
          onClick={onShare}
        >
          <Share2 className="h-4 w-4" />
        </Button>
        <Button
          variant="outline"
          size="icon"
          className="rounded-full border-black"
          onClick={onFlag}
        >
          {isFlagged ? 
            <FlagIcon className="h-4 w-4 text-black fill-black" /> : 
            <FlagIcon className="h-4 w-4" />
          }
        </Button>
      </div>
    </div>
  );
};

export default StatsBar;