import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

export const env = createEnv({
  /**
   * Specify your server-side environment variables schema here. This way you can ensure the app
   * isn't built with invalid env vars.
   */
  server: {
    DATABASE_URL: z.string().url(),
    REDIS_URL: z.string().url().optional(),
    AUTH_SECRET: z.string(),
    AUTH_URL: z.string().url(),
    DATA_ENCRYPTION_KEY: z.string(),
    PRIVY_APP_VERIFICATION_KEY: z.string(),
    PRIVY_APP_SECRET: z.string(),
    PRIVY_API_URL: z.string().url().default("https://auth.privy.io/api"),
    R2_ENDPOINT: z.string(),
    R2_ACCESS_ID: z.string(),
    R2_SECRET_KEY: z.string(),
    R2_BUCKET_NAME: z.string(),
    AWS_REGION: z.string().default("us-east-1"),
    CRON_SECRET: z.string(),
    ZERODEV_WEBHOOK_TOKEN: z.string(),
    RESEND_API_KEY: z.string(),
    SIGNER_PRIVATE_KEY: z.string(),
    REFUND_PRIVATE_KEY: z.string(),
    POST_PAYOUT_ROOT_PRIVATE_KEY: z.string(),
    SENDER_EMAIL: z.string(),
    // Comma-separated inboxes that receive a copy of every moderation email.
    // Unset or empty sends no moderation copies.
    MODERATION_EMAILS: z
      .string()
      .optional()
      .transform((value) =>
        (value ?? "")
          .split(",")
          .map((address) => address.trim())
          .filter((address) => address.length > 0)
      )
      .pipe(z.array(z.string().email())),
    BOTTLENECK_API_URL: z.string().url(),
    MOONPAY_SECRET_KEY: z.string(),
    METADATA_BASE_URL: z.string().url(),
    RAILWAY_CRON_URL: z.string().url(),
    FRONTEND_BASE_URL: z.string().url(),
    LOGO_URL: z.string().url().optional(),
    ALCHEMY_RPC_URL: z.string().url(),
    SENTRY_ENV: z.string().optional(),
    SENTRY_DSN: z.string().url().optional(),
    SENTRY_ORG: z.string().optional(),
    SENTRY_PROJECT: z.string().optional(),
    // Content-Security-Policy rollout control. Default to "report-only" so a new
    // policy can be soaked (violations logged in the browser console / Sentry)
    // before flipping to "enforce". Set "off" to disable entirely.
    CSP_MODE: z.enum(["off", "report-only", "enforce"]).default("report-only"),
    // Number of trusted reverse proxies in front of the app (e.g. the platform
    // edge). Used to pick the real client IP from x-forwarded-for so the value
    // cannot be spoofed by a client-supplied header. Railway/most PaaS = 1.
    RATE_LIMIT_TRUSTED_PROXIES: z.coerce.number().int().min(0).default(1),
    // Server-side enforcement of Terms & Conditions acceptance before a new
    // account is created. The authoritative consent record lives on the Privy
    // user (set via acceptTerms()); when enforced, POST /api/user refuses to
    // create a DB record for a Privy user that has not accepted. This requires
    // Terms/Privacy URLs to be configured in the Privy dashboard so the consent
    // can actually be recorded. Set to "false" to allow signups before that
    // dashboard step is complete (e.g. local/staging testing).
    REQUIRE_TERMS_ACCEPTANCE: z
      .enum(["true", "false"])
      .default("true")
      .transform((value) => value === "true"),
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
  },

  /**
   * Specify your client-side environment variables schema here. This way you can ensure the app
   * isn't built with invalid env vars. To expose them to the client, prefix them with
   * `NEXT_PUBLIC_`.
   */
  client: {
    // NEXT_PUBLIC_CLIENTVAR: z.string(),
    NEXT_PUBLIC_ZERODEV_PROJECT_ID: z.string(),
    NEXT_PUBLIC_PRIVY_APP_ID: z.string(),
    NEXT_PUBLIC_R2_BUCKET_URL: z.string().url(),
    NEXT_PUBLIC_BLOCK_EXPLORER_URL: z.string().url().default("https://sepolia.basescan.org"),
    NEXT_PUBLIC_GITHUB_AVATAR_HOSTNAME: z.string().default("avatars.githubusercontent.com"),
    NEXT_PUBLIC_HYPERLOGUE_CONTRACT_ADDRESS: z.string(),
    NEXT_PUBLIC_CHAIN_ID: z.string(),
    NEXT_PUBLIC_ALCHEMY_RPC_URL: z.string().url(),
    // Publishable key for the MoonPay on-ramp widget. Optional because the
    // widget is not part of the default build; the server-side
    // MOONPAY_SECRET_KEY is what signs widget URLs.
    NEXT_PUBLIC_MOONPAY_API_KEY: z.string().optional(),
    NEXT_PUBLIC_SENTRY_DSN: z.string().url().optional(),
  },

  /**
   * You can't destruct `process.env` as a regular object in the Next.js edge runtimes (e.g.
   * middlewares) or client-side so we need to destruct manually.
   */
  runtimeEnv: {
    DATABASE_URL: process.env.DATABASE_URL,
    REDIS_URL: process.env.REDIS_URL,
    AUTH_SECRET: process.env.AUTH_SECRET,
    AUTH_URL: process.env.AUTH_URL,
    DATA_ENCRYPTION_KEY: process.env.DATA_ENCRYPTION_KEY,
    NODE_ENV: process.env.NODE_ENV,
    NEXT_PUBLIC_ZERODEV_PROJECT_ID: process.env.NEXT_PUBLIC_ZERODEV_PROJECT_ID,
    NEXT_PUBLIC_PRIVY_APP_ID: process.env.NEXT_PUBLIC_PRIVY_APP_ID,
    NEXT_PUBLIC_R2_BUCKET_URL: process.env.NEXT_PUBLIC_R2_BUCKET_URL,
    PRIVY_APP_VERIFICATION_KEY: process.env.PRIVY_APP_VERIFICATION_KEY,
    PRIVY_APP_SECRET: process.env.PRIVY_APP_SECRET,
    PRIVY_API_URL: process.env.PRIVY_API_URL,
    R2_ENDPOINT: process.env.R2_ENDPOINT,
    R2_ACCESS_ID: process.env.R2_ACCESS_ID,
    R2_SECRET_KEY: process.env.R2_SECRET_KEY,
    R2_BUCKET_NAME: process.env.R2_BUCKET_NAME,
    CRON_SECRET: process.env.CRON_SECRET,
    ZERODEV_WEBHOOK_TOKEN: process.env.ZERODEV_WEBHOOK_TOKEN,
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    SIGNER_PRIVATE_KEY: process.env.SIGNER_PRIVATE_KEY,
    REFUND_PRIVATE_KEY: process.env.REFUND_PRIVATE_KEY,
    POST_PAYOUT_ROOT_PRIVATE_KEY: process.env.POST_PAYOUT_ROOT_PRIVATE_KEY,
    SENDER_EMAIL: process.env.SENDER_EMAIL,
    MODERATION_EMAILS: process.env.MODERATION_EMAILS,
    BOTTLENECK_API_URL: process.env.BOTTLENECK_API_URL,
    MOONPAY_SECRET_KEY: process.env.MOONPAY_SECRET_KEY,
    METADATA_BASE_URL: process.env.METADATA_BASE_URL,
    RAILWAY_CRON_URL: process.env.RAILWAY_CRON_URL,
    FRONTEND_BASE_URL: process.env.FRONTEND_BASE_URL,
    LOGO_URL: process.env.LOGO_URL,
    ALCHEMY_RPC_URL: process.env.ALCHEMY_RPC_URL,
    AWS_REGION: process.env.AWS_REGION,
    SENTRY_ENV: process.env.SENTRY_ENV,
    SENTRY_DSN: process.env.SENTRY_DSN,
    SENTRY_ORG: process.env.SENTRY_ORG,
    SENTRY_PROJECT: process.env.SENTRY_PROJECT,
    CSP_MODE: process.env.CSP_MODE,
    RATE_LIMIT_TRUSTED_PROXIES: process.env.RATE_LIMIT_TRUSTED_PROXIES,
    REQUIRE_TERMS_ACCEPTANCE: process.env.REQUIRE_TERMS_ACCEPTANCE,
    NEXT_PUBLIC_BLOCK_EXPLORER_URL: process.env.NEXT_PUBLIC_BLOCK_EXPLORER_URL,
    NEXT_PUBLIC_GITHUB_AVATAR_HOSTNAME: process.env.NEXT_PUBLIC_GITHUB_AVATAR_HOSTNAME,
    NEXT_PUBLIC_HYPERLOGUE_CONTRACT_ADDRESS: process.env.NEXT_PUBLIC_HYPERLOGUE_CONTRACT_ADDRESS,
    NEXT_PUBLIC_CHAIN_ID: process.env.NEXT_PUBLIC_CHAIN_ID,
    NEXT_PUBLIC_ALCHEMY_RPC_URL: process.env.NEXT_PUBLIC_ALCHEMY_RPC_URL,
    NEXT_PUBLIC_MOONPAY_API_KEY: process.env.NEXT_PUBLIC_MOONPAY_API_KEY,
    NEXT_PUBLIC_SENTRY_DSN: process.env.NEXT_PUBLIC_SENTRY_DSN,
  },
  /**
   * Run `build` or `dev` with `SKIP_ENV_VALIDATION` to skip env validation. This is especially
   * useful for Docker builds.
   */
  skipValidation: !!process.env.SKIP_ENV_VALIDATION,
  /**
   * Makes it so that empty strings are treated as undefined. `SOME_VAR: z.string()` and
   * `SOME_VAR=''` will throw an error.
   */
  emptyStringAsUndefined: true,
});
