import {withSentryConfig} from "@sentry/nextjs";
import { env } from "./env.js";
/** @type {import('next').NextConfig} */

// SKIP_ENV_VALIDATION bypasses the schema, so defaults are not applied and
// these can be undefined (CI lint, Docker builds). Emitting an entry with an
// undefined hostname makes Next reject the whole images config, so drop it.
function httpsHost(hostname) {
  return hostname ? [{ protocol: "https", hostname }] : [];
}

const nextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*",
      },
      ...httpsHost(
        env.NEXT_PUBLIC_R2_BUCKET_URL
          ? new URL(env.NEXT_PUBLIC_R2_BUCKET_URL).hostname
          : undefined
      ),
      ...httpsHost(env.NEXT_PUBLIC_GITHUB_AVATAR_HOSTNAME),
    ],
  },
  // @privy-io/react-auth v3 statically references optional peer packages for
  // features this app does not use (Solana wallets/funding, Stripe fiat onramp,
  // Farcaster-Solana). They are not installed, so webpack cannot resolve them.
  // Alias them to an empty module so they are stubbed in both server and client
  // bundles. These code paths never execute here, so the empty stubs are never
  // touched. (Do NOT use `externals: "commonjs ..."`; that injects `require()`
  // into the browser bundle and crashes the client with "require is not defined".)
  webpack: (config) => {
    config.resolve = config.resolve || {};
    config.resolve.alias = {
      ...(config.resolve.alias || {}),
      "@solana/kit": false,
      "@solana-program/memo": false,
      "@solana-program/system": false,
      "@solana-program/token": false,
      "@stripe/crypto": false,
      "@farcaster/mini-app-solana": false,
    };
    return config;
  },
};

export default withSentryConfig(nextConfig, {
// For all available options, see:
// https://www.npmjs.com/package/@sentry/webpack-plugin#options

org: env.SENTRY_ORG,
project: env.SENTRY_PROJECT,

// Only print logs for uploading source maps in CI
silent: !process.env.CI,

// For all available options, see:
// https://docs.sentry.io/platforms/javascript/guides/nextjs/manual-setup/

// Upload a larger set of source maps for prettier stack traces (increases build time)
widenClientFileUpload: true,

// Route browser requests to Sentry through a Next.js rewrite to circumvent ad-blockers.
// This can increase your server load as well as your hosting bill.
// Note: Check that the configured route will not match with your Next.js middleware, otherwise reporting of client-
// side errors will fail.
tunnelRoute: "/monitoring",

// Automatically tree-shake Sentry logger statements to reduce bundle size
disableLogger: true,

// Enables automatic instrumentation of Vercel Cron Monitors. (Does not yet work with App Router route handlers.)
// See the following for more information:
// https://docs.sentry.io/product/crons/
// https://vercel.com/docs/cron-jobs
automaticVercelMonitors: true,
});
