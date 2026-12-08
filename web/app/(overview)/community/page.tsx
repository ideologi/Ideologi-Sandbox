import { Suspense } from "react";
import { validatePrivyToken } from "@/app/lib/server/utils";
import {
  getUserConnections,
  getUserFollowing,
} from "@/app/lib/query/community";
import { Skeleton } from "@/components/ui/skeleton";
import CommunityStageNav from "@/app/ui/community/CommunityStageNav";
import CommunityListTable from "@/app/ui/community/CommunityListTable";


export const dynamic = "force-dynamic";

export default async function CommunityPage() {
  const payload = await validatePrivyToken();
  if (!payload?.sub) {
    throw new Error("Not authenticated");
  }
  const connections = await getUserConnections(payload.sub);
  // Dummy connections data
  // const connections = [
  //   {
  //     id: "4",
  //     privyId: "prv_4",
  //     username: "charles_h",
  //     firstName: "Charles",
  //     lastName: "Hoskinson",
  //     profilePictureUrl: "https://api.dicebear.com/7.x/avataaars/svg?seed=4",
  //     walletAddress: "0xijkl...mnop",
  //     bio: "Cardano founder. Blockchain educator.",
  //     followersCount: 300000,
  //     followingCount: 75,
  //     insights: 1,
  //     hyperloguesCount: 12,
  //     createdAt: "2022-01-01T00:00:00.000Z"
  //   },
  //   {
  //     id: "5",
  //     privyId: "prv_5",
  //     username: "ada_l",
  //     firstName: "Ada",
  //     lastName: "Lovelace",
  //     profilePictureUrl: "https://api.dicebear.com/7.x/avataaars/svg?seed=5",
  //     walletAddress: "0xpqrs...tuvw",
  //     bio: "First programmer. Blockchain enthusiast.",
  //     followersCount: 250000,
  //     followingCount: 42,
  //     insights: 6,
  //     hyperloguesCount: 7,
  //     createdAt: "2022-01-01T00:00:00.000Z"
  //   },
  //   {
  //     id: "6",
  //     privyId: "prv_6",
  //     username: "nick_s",
  //     firstName: "Nick",
  //     lastName: "Szabo",
  //     profilePictureUrl: "https://api.dicebear.com/7.x/avataaars/svg?seed=6",
  //     walletAddress: "0xwxyz...abcd",
  //     bio: "Smart contracts pioneer. Cryptocurrency researcher.",
  //     followersCount: 180000,
  //     insights: 10,
  //     followingCount: 30,
  //     hyperloguesCount: 20,
  //     createdAt: "2022-01-01T00:00:00.000Z"
  //   }
  // ];

  // const defaultTab = searchParams.tab || "connections";

  return (
    <div className="w-full h-full">
      <div className="w-full border-b border-gray-200 flex items-center justify-between">
        <CommunityStageNav />
      </div>
      <div className="mx-auto pb-6 mr-4">
        {/* <div className="flex items-center gap-3">
          <h1 className="text-xl font-bold text-gray-900">My Activity</h1>
        </div> */}
        {/* <Tabs defaultValue={defaultTab} className="w-full"> */}
        {/* <TabsList className="mb-6">
            <TabsTrigger value="connections">Connections</TabsTrigger>
            <TabsTrigger value="following">Following</TabsTrigger>
          </TabsList> */}

        {/* <TabsContent value="connections"> */}
        {connections.length === 0 ? (
          <div className="w-full h-48 flex items-center justify-center">
            <p className="text-center text-gray-500">No connections yet</p>
          </div>
        ) : (
          <Suspense fallback={<UserListSkeleton />}>
            <CommunityListTable data={connections} />
          </Suspense>
        )}
        {/* </TabsContent> */}

        {/* <TabsContent value="following"> */}
        {/* <Suspense fallback={<UserListSkeleton />}>
              <FollowingList userId={payload.sub} />
            </Suspense> */}
        {/* </TabsContent> */}
        {/* </Tabs> */}
      </div>
    </div>
  );
}

function UserListSkeleton() {
  return (
    <div className="space-y-4">
      {[...Array(5)].map((_, i) => (
        <div key={i} className="flex items-center gap-4">
          <Skeleton className="h-12 w-12 rounded-full" />
          <div className="space-y-2">
            <Skeleton className="h-4 w-[200px]" />
            <Skeleton className="h-4 w-[300px]" />
          </div>
        </div>
      ))}
    </div>
  );
}
