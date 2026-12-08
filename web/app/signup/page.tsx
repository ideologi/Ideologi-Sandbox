import { redirect } from "next/navigation";

import { safeRedirectParam } from "@/app/lib/utils/safe-redirect";

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string }>;
}) {
  const { redirect: redirectParam } = await searchParams;
  const target = safeRedirectParam(redirectParam);
  redirect(target ? `/?auth=signup&redirect=${encodeURIComponent(target)}` : "/?auth=signup");
}
