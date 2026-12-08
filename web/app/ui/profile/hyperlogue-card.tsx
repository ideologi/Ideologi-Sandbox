"use client";

import Link from "next/link";
import { formatDate } from "@/app/lib/utils";
import { Button } from "@/components/ui/button";
import { HyperlogueStatus } from "@/app/lib/constants";
interface HyperlogueCardProps {
  hyperlogue: {
    id: string;
    title: string;
    status: HyperlogueStatus;
    participantCount: number;
    payoutAmount?: number;
    payoutTokenSymbol?: string;
    submissionDeadline?: string;
  };
}

export function HyperlogueCard({ hyperlogue }: HyperlogueCardProps) {
  const getActionButton = () => {
    const baseProps = {
      asChild: true,
      variant: "outline" as const,
      size: "sm" as const,
    };

    switch (hyperlogue.status) {
      case HyperlogueStatus.DRAFT:
      case HyperlogueStatus.PUBLISHED:
        return (
          <Button {...baseProps}>
            <Link href={`/hyperlogue/${hyperlogue.id}`}>Join</Link>
          </Button>
        );
      case HyperlogueStatus.EVALUATING:
      case HyperlogueStatus.EVALUATION_COMPLETE:
        return (
          <Button {...baseProps}>
            <Link href={`/hyperlogue/${hyperlogue.id}`}>Details</Link>
          </Button>
        );
      case HyperlogueStatus.COMPLETED:
        return (
          <Button {...baseProps}>
            <Link href={`/hyperlogue/${hyperlogue.id}/results`}>
              View Results
            </Link>
          </Button>
        );
      default:
        return null;
    }
  };

  return (
    <div className="flex items-center justify-between p-4 border rounded-lg">
      <div className="flex-1">
        <h3 className="font-medium">{hyperlogue.title}</h3>
        <div className="flex gap-4 text-sm text-gray-500">
          <span>{hyperlogue.participantCount} participants</span>
          {hyperlogue.payoutAmount && (
            <span>
              {hyperlogue.payoutAmount} {hyperlogue.payoutTokenSymbol}
            </span>
          )}
          {hyperlogue.submissionDeadline && (
            <span>Deadline: {formatDate(hyperlogue.submissionDeadline)}</span>
          )}
        </div>
      </div>
      {getActionButton()}
    </div>
  );
}
