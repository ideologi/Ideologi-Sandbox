'use client'

import { Row } from "@tanstack/react-table";
import { Button } from "@/components/ui/button";
import { Eye } from "lucide-react";
import type { ModerationReport } from "@/app/lib/types/moderation";

interface ActionCellProps {
  row: Row<ModerationReport>;
  onOpenDetails: (report: ModerationReport) => void;
}

export const ActionCell = ({ row, onOpenDetails }: ActionCellProps) => {
  const report = row.original;

  return (
    <div className="flex justify-center">
      <Button
        variant="outline"
        size="sm"
        onClick={(e) => {
          e.stopPropagation();
          onOpenDetails(report);
        }}
        className="flex items-center gap-1"
      >
        <Eye className="h-3.5 w-3.5" />
        Open
      </Button>
    </div>
  );
};
