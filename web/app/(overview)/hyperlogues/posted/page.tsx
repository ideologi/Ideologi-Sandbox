import { Suspense } from "react";
import { Metadata } from "next";

import HyperlogueStageNav from "@/app/ui/hyperlogues/HyperlogueStageNav";
import LoadingSpinner from "@/components/LoadingSpinner";
import Table from "@/components/hyperlogue/Table";
import CreateHyperlogueButton from "@/components/hyperlogue/CreateHyperlogueButton";
import { HyperloguePageStage } from "@/app/lib/constants";
import { HyperlogueNavigationSource } from "@/app/lib/types/navigation";
import ContentPushDownWrapper from "@/components/ContentPushDownWrapper";
import { fetchOptionalUser } from "@/app/lib/data";

export const metadata: Metadata = {
  title: "Hyperlogues",
};

export const dynamic = "force-dynamic";
export default async function Page(props: {
  searchParams?: Promise<{
    query?: string;
    page?: string;
  }>;
}) {
  const searchParams = await props.searchParams;
  const query = searchParams?.query || "";
  const currentPage = Number(searchParams?.page) || 1;

  // Public page: user is null when logged out. Following is only shown for a user.
  const user = await fetchOptionalUser();

  return (
    <div className="">
      <ContentPushDownWrapper user={user} />
      <div className="w-full border-b border-gray-200 flex items-center justify-between">
        <HyperlogueStageNav />
        <CreateHyperlogueButton className="mr-3" />
      </div>

      {user && (
        <div className=" mx-auto py-3 pr-6">
          <div className="flex items-center">
            <h1 className="text-lg font-semibold text-gray-900 pl-16">
              Following
            </h1>
          </div>

          <Suspense key={`following-${query}-${currentPage}`} fallback={<LoadingSpinner />}>
            <Table
              query={query}
              currentPage={currentPage}
              status={HyperloguePageStage.POSTED}
              isFollowing={true}
              navigationSource={HyperlogueNavigationSource.HYPERLOGUES_POSTED_FOLLOWING}
            />
          </Suspense>
        </div>
      )}

      <div className=" mx-auto py-3 pr-6 border-t border-gray-200">
        <div className="flex items-center">
          <h1 className="text-lg font-semibold text-gray-900 pl-16">General</h1>
        </div>

        <Suspense key={`general-${query}-${currentPage}`} fallback={<LoadingSpinner />}>
          <Table
            query={query}
            currentPage={currentPage}
            status={HyperloguePageStage.POSTED}
            navigationSource={HyperlogueNavigationSource.HYPERLOGUES_POSTED_GENERAL}
          />
        </Suspense>
      </div>
    </div>
  );
}
