"use client";

import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";

interface InsightDetailHeaderProps {
  title: string;
  hyperlogueId: string;
  userSubmissionId?: string;
}

export default function InsightDetailHeader({
  title,
  hyperlogueId,
  userSubmissionId
}: InsightDetailHeaderProps) {
  return (
    <header className="sticky top-0 z-40 flex items-center justify-between border-b border-gray-200 bg-white">
      <div className="bg-white w-full overflow-x-auto">
        <div className="mx-auto pl-2 pr-2">
          <div className="relative flex items-center gap-2">
            <button
              onClick={() => window.history.back()}
              className="flex-shrink-0 p-2 ml-1 rounded-full border-2 border-transparent hover:border-black transition-colors"
            >
              <Image
                src="/assets/arrow.svg"
                alt="back"
                width={24}
                height={24}
                className="h-6 w-6"
              />
            </button>
            <div className="flex items-center gap-3">
              <h1 className="text-xl font-bold text-gray-900">{title}</h1>
            </div>
          </div>
        </div>
      </div>
      <div className="flex flex-col items-end mx-4">
        {userSubmissionId ? (
          <Link href={`/hyperlogues/${hyperlogueId}/insight/details?submissionId=${userSubmissionId}`}>
            <Button className="my-2">
              My Insight
            </Button>
          </Link>
        ) : <div className="h-10 my-2" />}
      </div>
    </header>
  );
}
