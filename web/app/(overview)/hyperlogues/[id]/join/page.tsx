import Form from "@/app/ui/hyperlogues/join-form";
import { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { fetchHyperlogue, fetchUser } from "@/app/lib/data";
import { hasUserJoinedHyperlogue } from "@/app/lib/query/submission";
import { getTokens } from "@/app/lib/query/token";
import { isRedacted } from "@/app/lib/server/redaction";

export const metadata: Metadata = {
  title: "Join Hyperlogue",
};

export const dynamic = "force-dynamic";
export default async function Page(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const id = params.id;
  const [hyperlogue, user, tokens] = await Promise.all([
    fetchHyperlogue(id),
    fetchUser(),
    getTokens(),
  ]);

  if (!hyperlogue || !user) {
    notFound();
  }

  // Get current user ID from Privy token
  const userId = user?.privyId;
  if (userId === hyperlogue.userId) {
    return notFound();
  }

  if (isRedacted(hyperlogue.moderationStatus)) {
    redirect(`/hyperlogues/${id}`);
  }

  // Check if user has already joined this hyperlogue
  let hasAlreadyJoined = false;
  if (userId) {
    hasAlreadyJoined = await hasUserJoinedHyperlogue(userId, id);
    if (hasAlreadyJoined) {
      redirect(`/hyperlogues/${id}`);
    }
  }

  return (
    <main>
      <Form hyperlogueId={id} hyperlogue={hyperlogue} hasAlreadyJoined={hasAlreadyJoined} tokens={tokens} />
    </main>
  );
}
