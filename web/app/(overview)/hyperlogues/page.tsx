import { Suspense } from "react";
import { Metadata } from "next";
import HyperlogueStageNav from "@/app/ui/hyperlogues/HyperlogueStageNav";
import LoadingSpinner from "@/components/LoadingSpinner";
import Table from "@/components/hyperlogue/Table";
import CreateHyperlogueButton from "@/components/hyperlogue/CreateHyperlogueButton";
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
  
  // Public page: user may be unauthenticated. fetchOptionalUser returns null
  // for a logged-out visitor but lets real errors propagate (no blanket catch).
  const user = await fetchOptionalUser();

  return (
    <div>
      <ContentPushDownWrapper user={user} />
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-gray-200 bg-white">
        <HyperlogueStageNav />
        <CreateHyperlogueButton className="mr-3" />
      </header>

      <main>
        {user && (
          <section className="py-3 pr-6">
            <div className="flex items-center">
              <h1 className="text-lg font-semibold text-gray-900 pl-4 sm:pl-16">
                Following
              </h1>
            </div>

            <Suspense
              key={`following-${query}-${currentPage}`}
              fallback={<LoadingSpinner />}
            >
              <Table
                query={query}
                currentPage={currentPage}
                isFollowing={true}
                navigationSource={
                  HyperlogueNavigationSource.HYPERLOGUES_OPEN_FOLLOWING
                }
              />
            </Suspense>
          </section>
        )}

        <section className="py-3 pr-6 border-t border-gray-200">
          <div className="flex items-center">
            <h1 className="text-lg font-semibold text-gray-900 pl-4 sm:pl-16">
              General
            </h1>
          </div>

          <Suspense
            key={`general-${query}-${currentPage}`}
            fallback={<LoadingSpinner />}
          >
            <Table
              query={query}
              currentPage={currentPage}
              navigationSource={
                HyperlogueNavigationSource.HYPERLOGUES_OPEN_GENERAL
              }
            />
          </Suspense>
        </section>
      </main>
    </div>
  );
}
