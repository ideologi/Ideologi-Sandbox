import { unstable_cache, revalidateTag } from "next/cache";
import { db } from "@/db";
import { platformSettings } from "@/db/schema";

type Settings = typeof platformSettings.$inferSelect;
type SettingKey = keyof Settings;

// Type-safe setting retrieval
export async function getSetting<K extends SettingKey>(
  key: K
): Promise<Settings[K] | undefined> {
  const settings = (await db.query.platformSettings.findFirst()) as
    | Settings
    | undefined;
  return settings?.[key];
}

// Type-safe setting update
export async function updateSetting<K extends SettingKey>(
  key: K,
  value: Settings[K],
  userId: string
) {
  return await db.update(platformSettings).set({
    [key]: value,
    updatedBy: userId,
    updatedAt: new Date().toISOString(),
  });
}

// Get all settings — cached per request cycle, revalidated on admin updates
export const getAllSettings = unstable_cache(
  async (): Promise<Settings | undefined> =>
    (await db.query.platformSettings.findFirst()) as Settings | undefined,
  ["platform-settings"],
  { tags: ["platform-settings"] }
);

export function revalidateSettingsCache() {
  revalidateTag("platform-settings");
}
