"use client";

import React from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import MarkdownRenderer from "@/components/MarkdownRenderer";

interface DescriptionSectionProps {
  description?: string | null;
}

const DescriptionSection: React.FC<DescriptionSectionProps> = ({ description }) => {
  if (description === "" || !description) {
    return <div>No description provided.</div>;
  }

  return (
    <ScrollArea className="h-fit mb-8 w-full max-w-full">
      <div className="max-w-full markdown-content" data-color-mode="light">
        <MarkdownRenderer
          source={description || "No description provided."}
          style={{
            fontSize: "20px",
            letterSpacing: "0.2px",
            lineHeight: "30px",
            color: "#4B5563",
            fontFamily: "Figtree",
            wordWrap: "break-word",
            overflowWrap: "break-word",
            wordBreak: "break-word",
            maxWidth: "100%",
            backgroundColor: "transparent"
          }}
        />
      </div>
    </ScrollArea>
  );
};

export default DescriptionSection;