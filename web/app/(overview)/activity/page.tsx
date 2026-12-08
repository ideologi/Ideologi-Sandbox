import { Suspense } from "react";
import { Metadata } from "next";
import {
  fetchParticipantHyperloguesPages,
  fetchInitiatorHyperloguesPages,
  fetchParticipantHyperlogues,
  fetchInitiatorHyperlogues,
  fetchUser
} from "@/app/lib/data";
import Pagination from "@/app/ui/hyperlogues/pagination";
import HyperlogueTable from "@/app/ui/hyperlogues/HyperlogueTable";
import LoadingSpinner from "@/components/LoadingSpinner";
import ActivityStageNav from '@/app/ui/activity/ActivityStageNav';
import Link from "next/link";
import { PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { HyperloguePageStage } from "@/app/lib/constants";
import { HyperlogueNavigationSource } from "@/app/lib/types/navigation";
import ContentPushDownWrapper from "@/components/ContentPushDownWrapper";

export const metadata: Metadata = {

  title: "Activity",
};

export const dynamic = "force-dynamic";
async function ParticipantHyperlogues({
  query,
  currentPage
}: {
  query: string;
  currentPage: number;
}) {
  const { hyperlogues } = await fetchParticipantHyperlogues(query, currentPage);
  return (
    <HyperlogueTable
      hyperlogues={hyperlogues}
      status={HyperloguePageStage.OPEN}
      navigationSource={HyperlogueNavigationSource.ACTIVITY_START_PARTICIPANT}
    />
  );
}

async function InitiatorHyperlogues({
  query,
  currentPage
}: {
  query: string;
  currentPage: number;
}) {
  const { hyperlogues } = await fetchInitiatorHyperlogues(query, currentPage);
  return (
    <HyperlogueTable
      hyperlogues={hyperlogues}
      status={HyperloguePageStage.OPEN}
      navigationSource={HyperlogueNavigationSource.ACTIVITY_START_INITIATOR}
    />
  );
}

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

  // Fetch user and page data
  const [user, participantTotalPages, initiatorTotalPages] = await Promise.all([
    fetchUser(),
    fetchParticipantHyperloguesPages(query),
    fetchInitiatorHyperloguesPages(query)
  ]);

  return (
    <div className="w-full">
      <ContentPushDownWrapper user={user} />
      <div className="w-full border-b border-gray-200 flex items-center justify-between ">
        <ActivityStageNav />
        <Link href="/hyperlogues/create" className="flex-shrink-0 mr-3">
          <Button
            size="sm"
            className="hidden sm:flex items-center gap-1"
          >
            Create Hyperlogue
          </Button>
          <Button
            size="icon"
            className="sm:hidden h-8 w-8 rounded-full"
            aria-label="Create Hyperlogue"
          >
            <PlusIcon className="h-4 w-4" />
          </Button>
        </Link>
      </div>
      <div className=" mx-auto py-3 pr-6">
        <div className="flex items-center">
          <h1 className="text-lg font-semibold text-gray-900 pl-4 sm:pl-16">
            Participant
          </h1>
        </div>
        <Suspense key={query + currentPage} fallback={<LoadingSpinner />}>
          <ParticipantHyperlogues query={query} currentPage={currentPage} />
        </Suspense>
        <div className="mt-5 flex w-full justify-center">
          <Pagination totalPages={participantTotalPages} />
        </div>
      </div>

      <div className=" mx-auto py-3 pr-6 border-t border-gray-200">
        <div className="flex items-center">
          <h1 className="text-lg font-semibold text-gray-900 pl-4 sm:pl-16">
            Initiator
          </h1>
        </div>
        <Suspense key={query + currentPage} fallback={<LoadingSpinner />}>
          <InitiatorHyperlogues query={query} currentPage={currentPage} />
        </Suspense>
        <div className="mt-5 flex w-full justify-center">
          <Pagination totalPages={initiatorTotalPages} />
        </div>
      </div>
    </div>
  );
}
