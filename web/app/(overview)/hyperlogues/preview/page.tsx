import PreviewHyperlogue from "@/components/hyperlogue/PreviewHyperlogue";
import React from "react";

export const dynamic = "force-dynamic";

export default async function page() {
  return (
    <div>
      <PreviewHyperlogue showSubmitButton={false} />
    </div>
  );
}
