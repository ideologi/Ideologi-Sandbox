"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import * as Sentry from "@sentry/nextjs";
import { reloadOnceForStaleBuild } from "@/app/lib/client/staleBuildReload";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();
  const [isReloading, setIsReloading] = useState(false);

  useEffect(() => {
    if (reloadOnceForStaleBuild(error)) {
      setIsReloading(true);
      return;
    }

    Sentry.captureException(error);
  }, [error]);

  if (isReloading) {
    return null;
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-4">
      <h2 className="mb-4 text-xl font-medium">Something went wrong!</h2>
      <div className="flex flex-col space-y-3">
        <button
          className="rounded-md bg-black px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-gray-800"
          onClick={() => {
            router.refresh();
            reset();
          }}
        >
          Try again
        </button>
        <button
          className="rounded-md bg-black px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-gray-800"
          onClick={() => window.history.back()}
        >
          Go back
        </button>
      </div>
    </main>
  );
}
