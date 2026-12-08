import { HyperlogueStatus } from "./types/hyperlogue";
import { HyperLogue_ADDRESS } from "./contract";
import { env } from "@/env";

export { HyperlogueStatus };

export const ITEMS_PER_PAGE = 100;

// Status Enums
export enum HyperloguePageStage {
  OPEN = "OPEN",
  IN_PROGRESS = "IN_PROGRESS",
  POSTED = "POSTED",
}

export const TIME_SCALE_MINUTES = 1;
export const DEFAULT_HOUR_OFFSET = 0;
export const ALLOWED_FILE_SIZE = 10485760; // 10MB
// Max image width/height in pixels. Guards against oversized uploads and
// decompression-bomb images (tiny file, enormous pixel dimensions).
export const MAX_IMAGE_DIMENSION = 8192;
export const ALLOWED_FILE_TYPES = ["image/jpeg", "image/png", "image/jpg", "image/webp"];
export const R2_BUCKET_URL = env.NEXT_PUBLIC_R2_BUCKET_URL;

export const hlAddress = HyperLogue_ADDRESS;

// Replace enum with const object for better SSR compatibility
export const HyperlogueCategory = {
  CROWDFUND: "crowdfund",
  TOKEN_EXCHANGE: "token_exchange",
  FREE: "free"
} as const;

export type HyperlogueCategory = typeof HyperlogueCategory[keyof typeof HyperlogueCategory];
