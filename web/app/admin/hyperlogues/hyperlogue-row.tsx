"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { HyperlogueStatus } from "@/app/lib/types/hyperlogue";
import { formatDate } from "@/app/lib/utils";
import { useState } from "react";
import { useToast } from "@/components/ui/use-toast";
import { Copy } from "lucide-react";
import { HyperlogueStatusManager } from "./hyperlogue-status-manager";
import MarkdownRenderer from "@/components/MarkdownRenderer";

interface HyperlogueRowProps {
  canModerate: boolean;
  hyperlogue: {
    id: string;
    userId: string;
    title: string;
    slug: string;
    description: string;
    isPublic: boolean;
    isPaid: boolean;
    license: string;
    amount: string;
    payoutAmount: string;
    entranceFee: string;
    initiatorContribution: string;
    participationContributionMinimum: string;
    payoutToken: string;
    payoutTokenDecimals: number;
    payoutTokenSymbol: string;
    displayAmount: string;
    merkleRoot: string;
    isPayoutRootPosted: boolean;
    minParticipants: number;
    matchesToEvaluate: number;
    evaluationsPerParticipant: number;
    submissionDeadline: string;
    evaluationStartDate: string;
    evaluationCompletionDate: string;
    insightPublishingDate: string;
    evaluationPhaseLength: number;
    status: HyperlogueStatus;
    moderationStatus: string | null;
    lastNotifiedStatus: string;
    pairingComplete: boolean;
    participantCount: number;
    claimStatus: string;
    lastClaimIndex: number;
    createdAt: string;
    updatedAt: string;
    creator?: {
      id: string;
      username: string;
    };
  };
  onUpdateStatus: (id: string, status: HyperlogueStatus, rejectTxHash?: `0x${string}`) => Promise<void>;
}

export function HyperlogueRow({ hyperlogue, onUpdateStatus, canModerate }: HyperlogueRowProps) {
  const [showDetails, setShowDetails] = useState(false);
  const { toast } = useToast();

  const copyToClipboard = (label: string, value?: string | number) => {
    if (value === undefined || value === null) return;
    navigator.clipboard.writeText(String(value)).catch(() => {});
    toast({
      title: "Copied to clipboard",
      description: label,
      variant: "default",
    });
  };

  return (
    <>
      <div
        onClick={() => setShowDetails(true)}
        className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50 cursor-pointer transition-colors"
      >
        <div>
          <h3 className="font-semibold">{hyperlogue.title}</h3>
          <p className="text-sm text-gray-500">
            Created by {hyperlogue.creator?.username ?? 'Unknown User'} on{" "}
            {formatDate(hyperlogue.createdAt)}
          </p>
          <p className="text-sm">Status: {hyperlogue.status}</p>
          {hyperlogue.moderationStatus && (
            <p className="text-sm">Moderation: {hyperlogue.moderationStatus}</p>
          )}
          <p className="text-sm">
            Participants: {hyperlogue.participantCount}
          </p>
        </div>
        <div className="flex gap-2">
          {canModerate && hyperlogue.status === HyperlogueStatus.UNPUBLISHED && (
            <HyperlogueStatusManager
              hyperlogueId={hyperlogue.id}
              submissionDeadline={hyperlogue.submissionDeadline}
              onStatusUpdate={onUpdateStatus}
            >
              {({ handleApprove, handleReject, isProcessing }) => (
                <>
                  <Button
                    variant="default"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleApprove(e);
                    }}
                    disabled={isProcessing}
                  >
                    {isProcessing ? "Processing..." : "Approve"}
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleReject(e);
                    }}
                    disabled={isProcessing}
                  >
                    {isProcessing ? "Processing..." : "Reject"}
                  </Button>
                </>
              )}
            </HyperlogueStatusManager>
          )}
        </div>
      </div>

      <Dialog open={showDetails} onOpenChange={setShowDetails}>
        <DialogContent className="max-w-5xl w-[95vw] max-h-[85vh] overflow-y-auto p-0">
          <DialogHeader className="sticky top-0 z-10 bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b p-6">
            <DialogTitle className="text-2xl font-bold">{hyperlogue.title}</DialogTitle>
            <div className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
              <span>Created by {hyperlogue.creator?.username ?? 'Unknown User'}</span>
              <span>•</span>
              <span>{formatDate(hyperlogue.createdAt)}</span>
            </div>
          </DialogHeader>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-6">
            <div className="space-y-6">
              <section className="bg-gray-50 p-4 rounded-lg">
                <h4 className="text-lg font-semibold mb-3">Basic Information</h4>
                <div className="space-y-4">
                  <div>
                    <div className="text-xs font-medium text-muted-foreground">ID</div>
                    <div className="mt-1 flex items-start gap-2">
                      <div className="font-mono text-xs break-all rounded-md border bg-background p-2">{hyperlogue.id}</div>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={(e) => {
                          e.stopPropagation();
                          copyToClipboard("ID", hyperlogue.id);
                        }}
                        aria-label="Copy ID"
                        title="Copy ID"
                      >
                        <Copy className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-medium text-muted-foreground">Slug</div>
                    <div className="mt-1 flex items-start gap-2">
                      <div className="font-mono text-xs break-all rounded-md border bg-background p-2">{hyperlogue.slug}</div>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={(e) => {
                          e.stopPropagation();
                          copyToClipboard("Slug", hyperlogue.slug);
                        }}
                        aria-label="Copy Slug"
                        title="Copy Slug"
                      >
                        <Copy className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-medium text-muted-foreground">Description</div>
                    <div className="mt-1 rounded-md border bg-background p-3 text-sm max-h-56 overflow-auto">
                      <MarkdownRenderer source={hyperlogue.description} />
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-medium text-muted-foreground">Public</div>
                    <div className="mt-1">
                      <Badge variant={hyperlogue.isPublic ? "secondary" : "outline"}>
                        {hyperlogue.isPublic ? "Public" : "Private"}
                      </Badge>
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-medium text-muted-foreground">Paid</div>
                    <div className="mt-1">
                      <Badge variant={hyperlogue.isPaid ? "secondary" : "outline"}>
                        {hyperlogue.isPaid ? "Paid" : "Free"}
                      </Badge>
                    </div>
                  </div>

                  <p className="break-words"><span className="font-medium">License:</span> {hyperlogue.license}</p>
                </div>
              </section>

              <section className="bg-gray-50 p-4 rounded-lg">
                <h4 className="text-lg font-semibold mb-3">Financial Details</h4>
                <div className="space-y-2">
                  <p><span className="font-medium">Amount:</span> {hyperlogue.displayAmount || hyperlogue.amount}</p>
                  <p><span className="font-medium">Payout Amount:</span> {hyperlogue.payoutAmount}</p>
                  <p><span className="font-medium">Entrance Fee:</span> {hyperlogue.entranceFee}</p>
                  <p><span className="font-medium">Initiator Contribution:</span> {hyperlogue.initiatorContribution}</p>
                  <p><span className="font-medium">Min Contribution:</span> {hyperlogue.participationContributionMinimum}</p>
                </div>
              </section>

              <section className="bg-gray-50 p-4 rounded-lg">
                <h4 className="text-lg font-semibold mb-3">Token Information</h4>
                <div className="space-y-3">
                  <div>
                    <div className="text-xs font-medium text-muted-foreground">Token</div>
                    <div className="mt-1 flex items-start gap-2">
                      <div className="font-mono text-xs break-all rounded-md border bg-background p-2">{hyperlogue.payoutToken}</div>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={(e) => {
                          e.stopPropagation();
                          copyToClipboard("Token", hyperlogue.payoutToken);
                        }}
                        aria-label="Copy Token"
                        title="Copy Token"
                      >
                        <Copy className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  <p><span className="font-medium">Token Symbol:</span> {hyperlogue.payoutTokenSymbol}</p>
                  <p><span className="font-medium">Token Decimals:</span> {hyperlogue.payoutTokenDecimals}</p>
                </div>
              </section>
            </div>

            <div className="space-y-6">
              <section className="bg-gray-50 p-4 rounded-lg">
                <h4 className="text-lg font-semibold mb-3">Participation Settings</h4>
                <div className="space-y-2">
                  <p><span className="font-medium">Min Participants:</span> {hyperlogue.minParticipants}</p>
                  <p><span className="font-medium">Matches to Evaluate:</span> {hyperlogue.matchesToEvaluate}</p>
                  <p><span className="font-medium">Evaluations Per Participant:</span> {hyperlogue.evaluationsPerParticipant}</p>
                  <p><span className="font-medium">Current Participants:</span> {hyperlogue.participantCount}</p>
                  <p><span className="font-medium">Pairing Complete:</span> {hyperlogue.pairingComplete ? 'Yes' : 'No'}</p>
                </div>
              </section>

              <section className="bg-gray-50 p-4 rounded-lg">
                <h4 className="text-lg font-semibold mb-3">Timeline</h4>
                <div className="space-y-2">
                  <p><span className="font-medium">Submission Deadline:</span> {formatDate(hyperlogue.submissionDeadline)}</p>
                  <p><span className="font-medium">Evaluation Start:</span> {formatDate(hyperlogue.evaluationStartDate)}</p>
                  <p><span className="font-medium">Evaluation End:</span> {formatDate(hyperlogue.evaluationCompletionDate)}</p>
                  <p><span className="font-medium">Publishing Date:</span> {formatDate(hyperlogue.insightPublishingDate)}</p>
                  <p><span className="font-medium">Phase Length:</span> {hyperlogue.evaluationPhaseLength} days</p>
                </div>
              </section>

              <section className="bg-gray-50 p-4 rounded-lg">
                <h4 className="text-lg font-semibold mb-3">Status Information</h4>
                <div className="space-y-2">
                  <p><span className="font-medium">Status:</span> <Badge variant="secondary">{hyperlogue.status}</Badge></p>
                  <p><span className="font-medium">Moderation Status:</span> {hyperlogue.moderationStatus ?? "None"}</p>
                  <p><span className="font-medium">Last Notified Status:</span> {hyperlogue.lastNotifiedStatus}</p>
                  <p><span className="font-medium">Claim Status:</span> {hyperlogue.claimStatus}</p>
                  <p><span className="font-medium">Last Claim Index:</span> {hyperlogue.lastClaimIndex}</p>
                  <p><span className="font-medium">Created:</span> {formatDate(hyperlogue.createdAt)}</p>
                  <p><span className="font-medium">Updated:</span> {formatDate(hyperlogue.updatedAt)}</p>
                </div>
              </section>

              <section className="bg-gray-50 p-4 rounded-lg">
                <h4 className="text-lg font-semibold mb-3">Merkle Tree Data</h4>
                <div className="space-y-3">
                  <div>
                    <div className="text-xs font-medium text-muted-foreground">Merkle Root</div>
                    <div className="mt-1 flex items-start gap-2">
                      <div className="font-mono text-xs break-all rounded-md border bg-background p-2 max-h-40 overflow-auto">{hyperlogue.merkleRoot}</div>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={(e) => {
                          e.stopPropagation();
                          copyToClipboard("Merkle Root", hyperlogue.merkleRoot);
                        }}
                        aria-label="Copy Merkle Root"
                        title="Copy Merkle Root"
                      >
                        <Copy className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  <div>
                    <div className="text-xs font-medium text-muted-foreground">Payout Root Posted</div>
                    <div className="mt-1">
                      <Badge variant={hyperlogue.isPayoutRootPosted ? "secondary" : "outline"}>
                        {hyperlogue.isPayoutRootPosted ? 'Yes' : 'No'}
                      </Badge>
                    </div>
                  </div>
                </div>
              </section>
            </div>
          </div>

          <div className="sticky bottom-0 bg-background border-t p-4 flex justify-end gap-2">
            {canModerate && hyperlogue.status === HyperlogueStatus.UNPUBLISHED && (
              <HyperlogueStatusManager
                hyperlogueId={hyperlogue.id}
                submissionDeadline={hyperlogue.submissionDeadline}
                onStatusUpdate={onUpdateStatus}
              >
                {({ handleApprove, handleReject, isProcessing }) => (
                  <>
                    <Button
                      variant="default"
                      onClick={handleApprove}
                      disabled={isProcessing}
                    >
                      {isProcessing ? "Processing..." : "Approve"}
                    </Button>
                    <Button
                      variant="destructive"
                      onClick={handleReject}
                      disabled={isProcessing}
                    >
                      {isProcessing ? "Processing..." : "Reject"}
                    </Button>
                  </>
                )}
              </HyperlogueStatusManager>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
