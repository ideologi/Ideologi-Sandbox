import { Suspense } from "react";
import { Metadata } from "next";
import Link from "next/link";
import { PlusIcon } from "lucide-react";

import HyperlogueStageNav from "@/app/ui/hyperlogues/HyperlogueStageNav";
import { HyperlogueNavigationSource } from "@/app/lib/types/navigation";
import { Button } from "@/components/ui/button";
import { HyperloguePageStage } from "@/app/lib/constants";
import Table from "@/components/hyperlogue/Table";
import LoadingSpinner from "@/components/LoadingSpinner";
import {
  fetchFollowingInProgressHyperloguesPages,
  fetchInProgressHyperloguesPages,
} from "@/app/lib/query/hyperlogue";
import ContentPushDownWrapper from "@/components/ContentPushDownWrapper";

export const metadata: Metadata = {
  title: "Hyperlogues",
};

export const dynamic = "force-dynamic";
export default async function Page(
  props: {
    searchParams?: Promise<{
      query?: string;
      page?: string;
    }>;
  }
) {
  const searchParams = await props.searchParams;
  const query = searchParams?.query || "";
  const currentPage = Number(searchParams?.page) || 1;

  return (
    <div className="">
      <ContentPushDownWrapper />
      <div className="w-full border-b border-gray-200 flex items-center justify-between ">
        <HyperlogueStageNav />
        <Link href="/hyperlogues/create">
          <Button className="mx-4">
            <span className="hidden md:block">Create Hyperlogue</span>
            <PlusIcon className="block md:hidden h-5 md:ml-4" />
          </Button>
        </Link>
      </div>

      <div className=" mx-auto py-3 pr-6">
        <div className="flex items-center">
          <h1 className="text-lg font-semibold text-gray-900 pl-16">Following</h1>
        </div>

        <Suspense key={query + currentPage} fallback={<LoadingSpinner />}>
          <Table
            query={query}
            currentPage={currentPage}
            status={HyperloguePageStage.IN_PROGRESS}
            isFollowing={true}
            navigationSource={HyperlogueNavigationSource.HYPERLOGUES_IN_PROGRESS_FOLLOWING}
          />
        </Suspense>
      </div>
      <div className=" mx-auto py-3 pr-6 border-t border-gray-200">
        <div className="flex items-center">
          <h1 className="text-lg font-semibold text-gray-900 pl-16">General</h1>
        </div>

        <Suspense key={query + currentPage} fallback={<LoadingSpinner />}>
          <Table
            query={query}
            currentPage={currentPage}
            status={HyperloguePageStage.IN_PROGRESS}
            navigationSource={HyperlogueNavigationSource.HYPERLOGUES_IN_PROGRESS_GENERAL}
          />
        </Suspense>
      </div>
    </div>
  );
}
