"use client";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/app/lib/utils";
import { SubmissionRow } from "@/app/admin/submissions/submission-row";

type Submission = {
  id: string;
  title: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  mindshare?: number;
  rewardAmount?: string;
  claimStatus: string;
  moderationStatus: string | null;
  hyperlogue?: {
    id: string;
    title: string;
  };
  user?: {
    id: string;
    username: string;
  };
};

interface SubmissionsTableProps {
  submissions: Submission[];
}

export default function SubmissionsTable({
  submissions,
}: SubmissionsTableProps) {
  if (submissions.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        No submissions found matching your criteria.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {submissions.map((submission) => (
        <SubmissionRow key={submission.id} submission={submission} />
      ))}
    </div>
  );
}
