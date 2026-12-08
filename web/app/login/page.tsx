import { redirect } from "next/navigation";

import { safeRedirectParam } from "@/app/lib/utils/safe-redirect";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string }>;
}) {
  const { redirect: redirectParam } = await searchParams;
  const target = safeRedirectParam(redirectParam);
  redirect(target ? `/?auth=login&redirect=${encodeURIComponent(target)}` : "/?auth=login");
}
