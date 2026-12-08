"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatDate } from "@/app/lib/utils";
import { useState, type SyntheticEvent } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import MarkdownRenderer from "@/components/MarkdownRenderer";

function hideBrokenImage(event: SyntheticEvent<HTMLElement>) {
  if (event.target instanceof HTMLImageElement) {
    event.target.hidden = true;
  }
}

interface SubmissionRowProps {
  submission: {
    id: string;
    title: string;
    description?: string;
    createdAt: string;
    updatedAt: string;
    mindshare?: number;
    rewardAmount?: string;
    claimStatus?: string;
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
}

export function SubmissionRow({ submission }: SubmissionRowProps) {
  const [showDetails, setShowDetails] = useState(false);

  return (
    <>
      <div
        onClick={() => setShowDetails(true)}
        className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50 cursor-pointer transition-colors"
      >
        <div>
          <h3 className="font-semibold">{submission.title}</h3>
          <p className="text-sm text-gray-500">
            By {submission.user?.username ?? "Unknown"} on{" "}
            {formatDate(submission.createdAt)}
          </p>
          <p className="text-sm">
            In{" "}
            <span className="text-blue-600">
              {submission.hyperlogue?.title ?? "Deleted Hyperlogue"}
            </span>
          </p>
          {submission.moderationStatus && (
            <p className="text-sm">Moderation: {submission.moderationStatus}</p>
          )}
          <div className="flex gap-2 mt-1">
            {submission.mindshare && (
              <span className="text-xs bg-purple-100 text-purple-800 px-2 py-1 rounded">
                Mindshare: {submission.mindshare}
              </span>
            )}
          </div>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              setShowDetails(true);
            }}
          >
            View Details
          </Button>
        </div>
      </div>

      <Dialog open={showDetails} onOpenChange={setShowDetails}>
        <DialogContent className="max-w-4xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold">{submission.title}</DialogTitle>
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <span>Created by {submission.user?.username ?? "Unknown"}</span>
              <span>•</span>
              <span>{formatDate(submission.createdAt)}</span>
            </div>
          </DialogHeader>

          <div className="mt-6 space-y-6">
            {/* Submission Content */}
            <div>
              <h3 className="text-lg font-semibold mb-2">Content</h3>
              <div className="bg-gray-50 p-4 rounded-md" onErrorCapture={hideBrokenImage}>
                {submission.description ? (
                  <MarkdownRenderer source={submission.description} />
                ) : (
                  "No content provided."
                )}
              </div>
            </div>

            <Separator />

            {/* Hyperlogue Info */}
            <div>
              <h3 className="text-lg font-semibold mb-2">Hyperlogue</h3>
              <Link
                href={`/hyperlogues/${submission.hyperlogue?.id}`}
                className="text-blue-600 hover:underline"
              >
                {submission.hyperlogue?.title ?? "Deleted Hyperlogue"}
              </Link>
            </div>

            <Separator />

            {/* Stats */}
            <div>
              <h3 className="text-lg font-semibold mb-2">Stats & Details</h3>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <span className="text-gray-500">ID:</span>{" "}
                  <span className="font-medium break-all">{submission.id}</span>
                </div>

                <div>
                  <span className="text-gray-500">User ID:</span>{" "}
                  <span className="font-medium break-all">{submission.user?.id || "Unknown"}</span>
                </div>

                {submission.mindshare && (
                  <div>
                    <span className="text-gray-500">Mindshare:</span>{" "}
                    <span className="font-medium">{submission.mindshare}</span>
                  </div>
                )}

                {submission.rewardAmount && (
                  <div>
                    <span className="text-gray-500">Reward Amount:</span>{" "}
                    <span className="font-medium">{submission.rewardAmount}</span>
                  </div>
                )}

                {submission.claimStatus && (
                  <div>
                    <span className="text-gray-500">Claim Status:</span>{" "}
                    <Badge
                      variant={submission.claimStatus === "CLAIMED" ? "default" :
                              submission.claimStatus === "PENDING" ? "secondary" : "outline"}
                    >
                      {submission.claimStatus}
                    </Badge>
                  </div>
                )}

                <div>
                  <span className="text-gray-500">Moderation Status:</span>{" "}
                  <span className="font-medium">{submission.moderationStatus ?? "None"}</span>
                </div>

                <div>
                  <span className="text-gray-500">Created:</span>{" "}
                  <span className="font-medium">{formatDate(submission.createdAt)}</span>
                </div>

                <div>
                  <span className="text-gray-500">Last Updated:</span>{" "}
                  <span className="font-medium">{formatDate(submission.updatedAt)}</span>
                </div>
              </div>
            </div>

            <Separator />

            {/* Actions */}
            <div className="flex justify-end gap-2">
              <Link href={`/profile/${submission.user?.id}`}>
                <Button variant="outline">View User Profile</Button>
              </Link>
              {submission.hyperlogue && (
                <Link href={`/hyperlogues/${submission.hyperlogue.id}/insight/details?submissionId=${submission.id}`}>
                  <Button variant="outline">View Insight</Button>
                </Link>
              )}
              <Button onClick={() => setShowDetails(false)}>Close</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
