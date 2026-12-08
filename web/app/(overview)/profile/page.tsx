import React, { Suspense } from "react";
import ProfileNav from "@/app/ui/profile/ProfileNav";
import {
  getCurrentUserProfile,
  getUserInitiatedHyperlogues,
  getUserParticipatedHyperlogues,
} from "@/app/lib/query/user";
import { getUserSocialLinksRecord } from "@/app/lib/query/socialLinks";
import { MapPin, Clock } from "lucide-react";
import Image from "next/image";
import { Skeleton } from "@/components/ui/skeleton";
import LoadingSpinner from "@/components/LoadingSpinner";
import ProfileTable from "@/app/ui/profile/profileTable";
import { notFound } from "next/navigation";
import { HyperlogueNavigationSource } from "@/app/lib/types/navigation";


export const dynamic = "force-dynamic";

export default async function page() {
  // fetch the current user profile
  const user = await getCurrentUserProfile();

  if (!user) {
    notFound();
  }

  // Get social links using the new normalized structure
  // This will try the new table first, then fall back to legacy JSON if needed
  const socialLinks = await getUserSocialLinksRecord(user.privyId);

  // Ensure URLs have https:// prefix
  Object.entries(socialLinks || {}).forEach(([platform, url]) => {
    if (url && typeof url === "string" && !url.match(/^https?:\/\//)) {
      socialLinks![platform] = `https://${url}`;
    }
  });

  function getSocialIcon(platform: string) {
    const className = "h-10 w-10";

    // Normalize the platform name to lowercase for comparison
    const normalizedPlatform = platform.toLowerCase();

    switch (normalizedPlatform) {
      case "instagram":
        return (
          <div className="rounded-full h-10 w-10 flex items-center justify-center">
            <Image
              src="/assets/instagram.svg"
              alt="Instagram"
              width={30}
              height={30}
            />
          </div>
        );
      case "linkedin":
        return (
          <div className="rounded-full h-10 w-10 flex items-center justify-center">
            <Image
              src="/assets/linkedin.svg"
              alt="Linkedin"
              width={30}
              height={30}
            />
          </div>
        );
      case "discord":
        return (
          <div className="rounded-full h-10 w-10 flex items-center justify-center">
            <Image
              src="/assets/discord.svg"
              alt="Discord"
              width={30}
              height={30}
            />
          </div>
        );
      case "bluesky":
        // Using a generic icon for Bluesky
        return (
          <div className="rounded-full h-10 w-10 flex items-center justify-center">
            <Image
              src="/assets/bluesky.svg"
              alt="Bluesky"
              width={30}
              height={30}
            />
          </div>
        );
      case "telegram":
        return (
          <div className="rounded-full h-10 w-10 flex items-center justify-center">
            <Image
              src="/assets/telegram.svg"
              alt="Telegram"
              width={30}
              height={30}
            />
          </div>
        );
      case "farcaster":
        return (
          <div className="rounded-full h-10 w-10 flex items-center justify-center">
            <Image
              src="/assets/farcaster.svg"
              alt="Farcaster"
              width={30}
              height={30}
            />
          </div>
        );
      default:
        // Provide a generic icon for unknown platforms
        return (
          <div className="bg-gray-400 rounded-full h-5 w-5 flex items-center justify-center">
            <span className="text-white text-xs">
              {platform.charAt(0).toUpperCase()}
            </span>
          </div>
        );
    }
  }

  return (
    <div className="">
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-gray-200 bg-white">
        <ProfileNav />
        {/* <Link href="/hyperlogues/create"> */}
        {/* <div className="mx-4"> */}
        {/* <FollowButton
            targetUserId={user.privyId}
            initialStatus={connectionStatus.status}
          /> */}
        {/* </div> */}
        {/* <Button className="mx-4">
            <span className="hidden md:block">Follow</span>
            <PlusIcon className="block h-5 md:hidden" />
          </Button> */}
        {/* </Link> */}
      </header>
      <div className="flex flex-col gap-6 my-4 ">
        {/* Profile Header */}
        <div className="flex flex-col gap-6 border-b pb-6 pl-4 sm:pl-16 pr-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 sm:gap-6">
            <div className="relative h-20 w-20 sm:h-24 sm:w-24 flex-shrink-0">
              <Image
                src={user.profilePictureUrl || "/assets/default_profile.svg"}
                alt={user.username || "Profile"}
                className="rounded-full object-cover"
                fill
              />
            </div>
            <div className="flex flex-col w-full min-w-0">
              <h1 className="text-2xl font-bold">
                {user.displayName ||
                  `${user.firstName || ""} ${user.lastName || ""}`}
              </h1>
              <p className="text-gray-600">@{user.username || ""}</p>
              <div className="flex flex-col sm:grid sm:grid-cols-3 gap-2 sm:gap-4 mt-2">
                <div className="sm:col-span-1">
                  <p className="text-gray-600 line-clamp-3 break-words">
                    {user.bio || "No bio provided."}
                  </p>
                </div>
                <div className="sm:col-span-1 flex flex-row flex-wrap gap-3 sm:justify-center sm:items-end">
                  {user.location && (
                    <div className="flex items-center gap-2 text-gray-600">
                      <MapPin className="h-4 w-4 flex-shrink-0" />
                      <span>{user.location}</span>
                    </div>
                  )}
                  <div className="flex items-center gap-2 text-gray-600">
                    <Clock className="h-4 w-4 flex-shrink-0" />
                    <span>{user.timezone ? user.timezone.toUpperCase() : "No timezone set"}</span>
                  </div>
                </div>
                <div className="sm:col-span-1 flex items-center gap-1">
                  {socialLinks &&
                    Object.entries(socialLinks).map(([platform, url]) => {
                      if (!url || typeof url !== "string") return null;
                      const icon = getSocialIcon(platform);
                      return (
                        <a
                          key={platform}
                          href={typeof url === "string" ? url : `#${platform}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-gray-600 hover:text-gray-900"
                        >
                          {icon}
                        </a>
                      );
                    })}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Hyperlogues Tabs */}
        {/* <Tabs defaultValue="initiator" className="w-full">
          <TabsList>
            <TabsTrigger value="initiator">Initiator</TabsTrigger>
            <TabsTrigger value="participant">Participant</TabsTrigger>
          </TabsList> */}

        {/* <TabsContent value="initiator"> */}
        <Suspense fallback={<HyperlogueListSkeleton />}>
          <InitiatorHyperlogues userId={user.privyId} />
        </Suspense>
        {/* </TabsContent> */}

        {/* <TabsContent value="participant"> */}
        <Suspense fallback={<HyperlogueListSkeleton />}>
          <ParticipantHyperlogues userId={user.privyId} />
        </Suspense>
        {/* </TabsContent> */}
        {/* </Tabs> */}
        {/* </div> */}
      </div>
    </div>
  );
}

async function InitiatorHyperlogues({ userId }: { userId: string }) {
  const hyperlogues = await getUserInitiatedHyperlogues(userId);
  return (
    <section className="py-6 pr-6">
      <div className="flex items-center">
        <h1 className="text-lg font-semibold text-gray-900 pl-4 sm:pl-[68px]">
          Initiator
        </h1>
      </div>

      {hyperlogues.length > 0 ? (
        <Suspense
          key={`general-${hyperlogues}-${1}`}
          fallback={<LoadingSpinner />}
        >
          <ProfileTable
            query={JSON.stringify(hyperlogues)}
            currentPage={1}
            navigationSource={
              HyperlogueNavigationSource.PROFILE_HYPERLOGUES_INITIATOR
            }
            userId={userId}
          />
        </Suspense>
      ) : (
        <div className="w-full h-48 flex items-center justify-center">
          <p className="text-center text-gray-500">No hyperlogues initiated yet</p>
        </div>
      )}
    </section>
  );
}
async function ParticipantHyperlogues({ userId }: { userId: string }) {
  const hyperlogues = await getUserParticipatedHyperlogues(userId);
  return (
    <section className="py-6 pr-6">
      <div className="flex items-center">
        <h1 className="text-lg font-semibold text-gray-900 pl-4 sm:pl-[68px]">
          Participant
        </h1>
      </div>

      <Suspense
        key={`general-${hyperlogues}-${1}`}
        fallback={<LoadingSpinner />}
      >
        {!(hyperlogues.length > 0) ? (
          <div className="w-full h-48 flex items-center justify-center">
            <p className="text-center text-gray-500">No hyperlogues participated in yet</p>
          </div>
        ) : (
          <ProfileTable
            query={JSON.stringify(hyperlogues)}
            currentPage={1}
            userId={userId}
            navigationSource={
              HyperlogueNavigationSource.PROFILE_HYPERLOGUES_PARTICIPANT
            }
          />
        )}
      </Suspense>
    </section>
  );
}

function HyperlogueListSkeleton() {
  return (
    <div className="space-y-4">
      {[...Array(3)].map((_, i) => (
        <div key={i} className="p-4 border rounded-lg">
          <div className="space-y-2">
            <Skeleton className="h-5 w-2/3" />
            <div className="flex gap-4">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-4 w-32" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
