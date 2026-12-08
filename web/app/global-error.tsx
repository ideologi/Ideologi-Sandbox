"use client";

import * as Sentry from "@sentry/nextjs";
import NextError from "next/error";
import { useEffect, useState } from "react";
import { reloadOnceForStaleBuild } from "@/app/lib/client/staleBuildReload";

export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  const [isReloading, setIsReloading] = useState(false);

  useEffect(() => {
    if (reloadOnceForStaleBuild(error)) {
      setIsReloading(true);
      return;
    }

    Sentry.captureException(error);
  }, [error]);

  return (
    <html>
      <body>
        {/* `NextError` is the default Next.js error page component. Its type
        definition requires a `statusCode` prop. However, since the App Router
        does not expose status codes for errors, we simply pass 0 to render a
        generic error message. */}
        {isReloading ? null : <NextError statusCode={0} />}
      </body>
    </html>
  );
}
