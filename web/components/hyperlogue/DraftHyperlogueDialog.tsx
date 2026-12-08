"use client";

import React, { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { usePrivy } from "@privy-io/react-auth";
import { HyperlogueStatus } from "@/app/lib/types/hyperlogue";
import { Badge } from "@/components/ui/badge";
import { Loader2 } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { useHyperlogueForm, type DraftHyperlogue } from "@/app/lib/store/hyperlogueForm";
import { stripMarkdown } from "@/app/lib/utils";

interface DraftHyperlogueDialogProps {
  onSelectDraft: (draft: DraftHyperlogue) => void;
  trigger: React.ReactNode;
}

export function DraftHyperlogueDialog({
  onSelectDraft,
  trigger,
}: DraftHyperlogueDialogProps) {
  const [open, setOpen] = useState(false);
  const { user } = usePrivy();
  const { toast } = useToast();
  const { 
    loadDraftById, 
    loadDraftList, 
    asyncState, 
    draftList, 
    clearError 
  } = useHyperlogueForm();

  const loadDrafts = async () => {
    if (!user?.id) return;

    clearError();
    const success = await loadDraftList(user.id);
    
    if (!success && asyncState.error) {
      toast({
        title: "Error",
        description: asyncState.error,
        variant: "destructive",
      });
    }
  };

  const handleOpenChange = (isOpen: boolean) => {
    setOpen(isOpen);
    if (isOpen) {
      loadDrafts();
    }
  };

  const handleSelectDraft = async (draft: DraftHyperlogue) => {
    const success = await loadDraftById(draft.id);
    
    if (success) {
      onSelectDraft(draft);
      setOpen(false);
      toast({
        title: "Success",
        description: "Draft loaded successfully",
      });
    } else if (asyncState.error) {
      toast({
        title: "Error",
        description: asyncState.error,
        variant: "destructive",
      });
    }
  };

  const getStatusBadge = (status: HyperlogueStatus) => {
    switch (status) {
      case HyperlogueStatus.DRAFT:
        return <Badge variant="outline">Draft</Badge>;
      case HyperlogueStatus.UNPUBLISHED:
        return <Badge variant="outline">Unpublished</Badge>;
      default:
        return null;
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl">Select a Draft Hyperlogue</DialogTitle>
        </DialogHeader>

        {(asyncState.isLoading && (asyncState.lastOperation === "loadDraftList" || asyncState.lastOperation === "loadDraft")) ? (
          <div className="flex items-center justify-center py-10">
            <Loader2 className="h-8 w-8 animate-spin text-gray-500" />
            <span className="ml-2 text-gray-500">
              {asyncState.lastOperation === "loadDraft" ? "Loading draft..." : "Loading drafts..."}
            </span>
          </div>
        ) : draftList.length === 0 ? (
          <div className="py-8 text-center">
            <p className="text-gray-600">No hyperlogues found.</p>
          </div>
        ) : (
          <div className="space-y-4 mt-4">
            {draftList.map((draft) => (
              <div
                key={draft.id}
                className="p-4 border-2 border-gray-200 rounded-lg hover:border-black cursor-pointer transition-colors"
                onClick={() => handleSelectDraft(draft)}
              >
                <div className="flex justify-between items-start">
                  <h3 className="font-medium text-lg">{draft.title || 'Untitled'}</h3>
                  {getStatusBadge(draft.status)}
                </div>
                <p className="text-gray-600 text-sm mt-2 line-clamp-2">
                  {draft.description ? (
                    stripMarkdown(draft.description)
                  ) : 'No description'}
                </p>
                <div className="flex gap-4 mt-3 text-xs text-gray-500">
                  <span>Participants: {draft.minParticipants}</span>
                  <span>Matches: {draft.matchesToEvaluate}</span>
                  {draft.payoutAmount && draft.payoutTokenSymbol && (
                    <span>
                      Payout: {draft.payoutAmount} {draft.payoutTokenSymbol}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        <DialogFooter className="mt-4">
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
