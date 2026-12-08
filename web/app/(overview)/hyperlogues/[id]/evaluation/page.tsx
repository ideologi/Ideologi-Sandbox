import { fetchEvaluationPair, fetchHyperlogue, fetchUser } from "@/app/lib/data";
import DebateUI from "./client";
import { notFound, redirect } from "next/navigation";

export type EvaluationPair = Awaited<
  ReturnType<typeof fetchEvaluationPair>
>[number];


export const dynamic = "force-dynamic";

export default async function Page(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    const [hyperlogue, user] = await Promise.all([
      fetchHyperlogue(params.id),
      fetchUser(),
    ]);

    if (!hyperlogue) {
      return notFound();
    }

    const pairs = await fetchEvaluationPair(hyperlogue.id);

    if (!pairs || pairs.length === 0) {
      return redirect(`/hyperlogues/${hyperlogue.id}`);
    }

    return (
      <DebateUI pairs={pairs} hyperlogue={hyperlogue} user={user} />
    );
  } catch (error) {
    console.error('Error fetching data:', error);
    return notFound();
  }
}
