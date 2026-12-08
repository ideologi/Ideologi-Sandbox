// This file configures the initialization of Sentry on the client.
// The added config here will be used whenever a users loads a page in their browser.
// https://docs.sentry.io/platforms/javascript/guides/nextjs/

import * as Sentry from "@sentry/nextjs";
import { reloadOnceForStaleBuild } from "@/app/lib/client/staleBuildReload";

Sentry.init({
  // Reporting is off when this is unset.
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,

  // Add optional integrations for additional features
  integrations: [
    Sentry.replayIntegration(),
  ],

  // Define how likely traces are sampled. Adjust this value in production, or use tracesSampler for greater control.
  tracesSampleRate: 1,

  // Define how likely Replay events are sampled.
  // This sets the sample rate to be 10%. You may want this to be 100% while
  // in development and sample at a lower rate in production
  replaysSessionSampleRate: 0.1,

  // Define how likely Replay events are sampled when an error occurs.
  replaysOnErrorSampleRate: 1.0,

  // Setting this option to true will print useful information to the console while you're setting up Sentry.
  debug: false,
});

// A chunk request that fails mid-navigation can surface as a bare window
// error without reaching a React error boundary, so the recovery is wired up
// here as well as in the boundaries themselves.
if (typeof window !== "undefined") {
  window.addEventListener("error", (event) => {
    reloadOnceForStaleBuild(event.error ?? event.message);
  });

  window.addEventListener("unhandledrejection", (event) => {
    reloadOnceForStaleBuild(event.reason);
  });
}

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;