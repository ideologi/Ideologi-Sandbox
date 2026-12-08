"use client";
import React from "react";
import Image from "next/image";
import Link from "next/link";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Bookmark, Share2, FlagIcon } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { formatTokenAmountWithSymbol, parseTokenSymbol } from "@/app/lib/utils";
import { SupportedToken } from "@/db/schema";

interface DetailHeaderProps {
  hyperlogue: any;
  compare?: boolean;
  source?: string;
  profileId?: string;
  hyperloguesForNavigation: any[];
  currentIndex: number;
  navigateToPreviousHyperlogue: () => void;
  navigateToNextHyperlogue: () => void;
  isPayoutLoading: boolean;
  payoutAmount?: string;
  payoutToken?: string;
  tokens: SupportedToken[];
  hyperlogueType: number;
  isZeroAddress: boolean;
  isBookmarked: boolean;
  isBookmarkLoading: boolean;
  handleBookmarkToggle: () => void;
  isFlagged: boolean;
  onShare: () => void;
  onFlag: () => void;
}

const DetailHeader: React.FC<DetailHeaderProps> = ({
  hyperlogue,
  compare = false,
  source,
  profileId,
  hyperloguesForNavigation,
  currentIndex,
  navigateToPreviousHyperlogue,
  navigateToNextHyperlogue,
  isPayoutLoading,
  payoutAmount,
  payoutToken,
  tokens,
  hyperlogueType,
  isZeroAddress,
  isBookmarked,
  isBookmarkLoading,
  handleBookmarkToggle,
  isFlagged,
  onShare,
  onFlag,
}) => {
  return (
    <div className="mb-8">
      {/* Mobile: nav arrows on their own row above title */}
      {!compare && source && (
        <div className="flex items-center gap-2 mb-2 sm:hidden">
          <Image
            src={"/assets/chevron_backward.svg"}
            alt="Backward"
            width={16}
            height={16}
            className={`h-4 w-4 ${currentIndex === 0 ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
            onClick={navigateToPreviousHyperlogue}
          />
          <Image
            src={"/assets/chevron_forward.svg"}
            alt="Forward"
            width={16}
            height={16}
            className={`h-4 w-4 ${currentIndex === hyperloguesForNavigation.length - 1 ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
            onClick={navigateToNextHyperlogue}
          />
        </div>
      )}
      <div className="flex items-center justify-between my-4">
        <h1 className="text-3xl sm:text-4xl font-bold">{hyperlogue?.title}</h1>
        {/* Desktop: nav arrows adjacent to title */}
        {!compare && source && (
          <div className="hidden sm:flex items-center gap-4">
            <div className="flex items-top gap-2">
              <Image
                src={"/assets/chevron_backward.svg"}
                alt="Backward"
                width={16}
                height={16}
                className={`h-4 w-4 mr-1 ${currentIndex === 0 ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
                onClick={navigateToPreviousHyperlogue}
              />
              <Image
                src={"/assets/chevron_forward.svg"}
                alt="Forward"
                width={16}
                height={16}
                className={`h-4 w-4 mr-1 ${currentIndex === hyperloguesForNavigation.length - 1 ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
                onClick={navigateToNextHyperlogue}
              />
            </div>
          </div>
        )}
      </div>
      <div className="flex items-center justify-between gap-4 mb-2">
        <div className="flex items-center gap-2">
          <Link href={`/profile/${hyperlogue?.user.privyId}`}>
            <Avatar className="h-8 w-8">
              <AvatarImage
                src={hyperlogue?.user.profilePictureUrl ?? "/assets/default_profile.svg"}
                alt="Author"
              />
              <AvatarFallback>MJ</AvatarFallback>
            </Avatar>
          </Link>
          <span className="text-sm font-medium">
            {(() => {
              if (hyperlogue?.user.displayName) return hyperlogue.user.displayName;
              const firstName = hyperlogue?.user.firstName;
              const lastName = hyperlogue?.user.lastName;
              if (firstName && lastName) return `${firstName} ${lastName}`;
              if (firstName) return firstName;
              if (lastName) return lastName;
              return "Anon";
            })()}
            <div className="text-sm text-gray-500">{`@${hyperlogue?.user.username || "Anonymous"}`}</div>
          </span>
        </div>
        {/* Published on is not accurate in source; keeping placeholder or remove */}
      </div>

      {/* Stats Bar */}
      <div className="flex items-center justify-between py-2 border-y border-gray-200 font-semibold">
        <div className="flex gap-8">
          <div>
            <span className="font-bold">{hyperlogue?.participantCount}</span>
            <span className="ml-2">Participants</span>
          </div>
          <div>
            <span className="font-bold">
              {hyperlogueType === 1 /* FREE */ ? (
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
            className={`rounded-full border-black`}
            onClick={handleBookmarkToggle}
            disabled={isBookmarkLoading}
          >
            {isBookmarked ? (
              <Bookmark className="h-4 w-4 text-black fill-black" />
            ) : (
              <Bookmark className="h-4 w-4" />
            )}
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
            {isFlagged ? (
              <FlagIcon className="h-4 w-4 text-black fill-black" />
            ) : (
              <FlagIcon className="h-4 w-4" />
            )}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default DetailHeader;
