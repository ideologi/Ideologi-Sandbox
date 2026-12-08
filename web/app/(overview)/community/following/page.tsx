import { Suspense } from "react";
import { validatePrivyToken } from "@/app/lib/server/utils";
import {
  getUserFollowing,
  getUserConnections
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

  const following = await getUserFollowing(payload.sub);

  // Dummy following data
  // const following = [
  //   {
  //     id: "1",
  //     privyId: "prv_1",
  //     username: "satoshi_n",
  //     firstName: "Satoshi",
  //     lastName: "Nakamoto",
  //     profilePictureUrl: "https://api.dicebear.com/7.x/avataaars/svg?seed=1",
  //     walletAddress: "0x1234...5678",
  //     bio: "Creator of Bitcoin. Decentralization enthusiast.",
  //     followersCount: 1000000,
  //     followingCount: 0,
  //     insights: 6,
  //     hyperloguesCount: 1,
  //     createdAt: "2022-01-01T00:00:00.000Z"
  //   },
  //   {
  //     id: "2",
  //     privyId: "prv_2",
  //     username: "vbuterin",
  //     firstName: "Vitalik",
  //     lastName: "Buterin",
  //     profilePictureUrl: "https://api.dicebear.com/7.x/avataaars/svg?seed=2",
  //     walletAddress: "0x9876...4321",
  //     bio: "Ethereum co-founder. Blockchain researcher.",
  //     followersCount: 500000,
  //     insights: 3,
  //     followingCount: 100,
  //     hyperloguesCount: 15,
  //     createdAt: "2022-01-01T00:00:00.000Z"
  //   },
  //   {
  //     id: "3",
  //     privyId: "prv_3",
  //     username: "gavin_wood",
  //     firstName: "Gavin",
  //     lastName: "Wood",
  //     insights: 12,
  //     profilePictureUrl: "https://api.dicebear.com/7.x/avataaars/svg?seed=3",
  //     walletAddress: "0xabcd...efgh",
  //     bio: "Polkadot founder. Web3 architect.",
  //     followersCount: 200000,
  //     followingCount: 50,
  //     hyperloguesCount: 8,
  //     createdAt: "2022-01-01T00:00:00.000Z"
  //   }
  // ];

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
        {following.length === 0 ? (
          <div className="w-full h-48 flex items-center justify-center">
            <p className="text-center text-gray-500">No following yet</p>
          </div>
        ) : (
          <Suspense fallback={<UserListSkeleton />}>
            <CommunityListTable data={following} />
          </Suspense>
        )}
        {/* </TabsContent> */}

        {/* <TabsContent value="following"> */}
        {/* <Suspense fallback={<UserListSkeleton />}>
              <CommunityListTable userId={payload.sub} />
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
