import { Metadata } from "next";
import HyperlogueCreationForm from "@/components/hyperlogue/HyperlogueCreationForm";
import { getAllSettings } from "@/app/lib/settings";
import { tokensWithCreationSupport } from "@/app/lib/query/token";
import { fetchUser } from "@/app/lib/query/user";

export const metadata: Metadata = {
  title: "Create Hyperlogue",
};

export const dynamic = "force-dynamic";
export default async function Page() {
  const [settings, supportedTokens, currentUser] = await Promise.all([
    getAllSettings(),
    tokensWithCreationSupport(),
    fetchUser(),
  ]);

  return (
    <>
      <HyperlogueCreationForm
        settings={settings}
        supportedTokens={supportedTokens}
        currentUser={currentUser}
      />
    </>
  );
}
