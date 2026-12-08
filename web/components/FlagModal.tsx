"use client";

import React, { useState, useEffect, useRef } from "react";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/use-toast";
import { getCsrfHeaders } from "@/app/lib/client/csrf";
import { FlagStatus, type FlagState } from "@/app/lib/types/moderation";

interface FlagModalProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    hyperlogueId: string;
    flaggedInsightId?: string;
    title?: string;
    flagState: FlagState;
    onFlagStateChange: (state: FlagState) => void;
}

const DISABLED_BUTTON_STYLE = { color: 'black', backgroundColor: '#e5e7eb', borderColor: '#d1d5db' };

const FlagModal: React.FC<FlagModalProps> = ({
    open,
    onOpenChange,
    hyperlogueId,
    flaggedInsightId,
    title = "Report Hyperlogue",
    flagState,
    onFlagStateChange,
}) => {
    const [reason, setReason] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [capMessage, setCapMessage] = useState<string | null>(null);
    const { toast } = useToast();
    const timeoutRef = useRef<NodeJS.Timeout | null>(null);

    const contentLabel = title.includes('Hyperlogue') ? 'hyperlogue' : 'insight';
    const isPending = flagState.status === FlagStatus.PENDING;
    const isReviewed = !flagState.canChange;

    useEffect(() => {
        if (!open) {
            setCapMessage(null);
        }
    }, [open]);

    useEffect(() => {
        return () => {
            if (timeoutRef.current) {
                clearTimeout(timeoutRef.current);
            }
        };
    }, []);

    const closeAfterDelay = () => {
        if (timeoutRef.current) {
            clearTimeout(timeoutRef.current);
        }
        timeoutRef.current = setTimeout(() => {
            onOpenChange(false);
        }, 1500);
    };

    const applyResponse = async (response: Response, successMessage: string) => {
        const data = await response.json().catch(() => ({}));

        if (response.status === 429) {
            setCapMessage(data.message || "You've reached the limit for flagging this content. Please try again later.");
            return;
        }

        if (data && "status" in data && "canChange" in data) {
            onFlagStateChange({ status: data.status, canChange: data.canChange });
        }

        if (!response.ok) {
            throw new Error(data.error || `Failed to update your report for this ${contentLabel}`);
        }

        toast({ title: "Success", description: successMessage });
        closeAfterDelay();
    };

    const handleSubmit = async () => {
        if (!reason.trim()) {
            toast({
                variant: "destructive",
                title: "Error",
                description: `Please provide a reason for flagging this ${contentLabel}.`
            });
            return;
        }

        setIsSubmitting(true);
        try {
            const response = await fetch("/api/hyperlogue/flag", {
                method: "POST",
                headers: {
                    ...getCsrfHeaders(),
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    hyperlogueId,
                    flaggedInsightId,
                    reason,
                }),
            });

            await applyResponse(response, "Thank you for your report. It has been submitted successfully.");
            if (response.ok) {
                setReason("");
            }
        } catch (err) {
            toast({
                variant: "destructive",
                title: "Error",
                description: err instanceof Error ? err.message : "An error occurred while flagging"
            });
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleRemove = async () => {
        setIsSubmitting(true);
        try {
            const url = new URL("/api/hyperlogue/flag", window.location.origin);
            url.searchParams.append("hyperlogueId", hyperlogueId);
            if (flaggedInsightId) {
                url.searchParams.append("flaggedInsightId", flaggedInsightId);
            }

            const response = await fetch(url, {
                method: "DELETE",
                headers: getCsrfHeaders(),
            });

            await applyResponse(response, "Your flag has been removed.");
        } catch (err) {
            toast({
                variant: "destructive",
                title: "Error",
                description: err instanceof Error ? err.message : "An error occurred while removing your flag"
            });
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle className="text-xl font-bold">{title || "Report Hyperlogue"}</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                    {isReviewed ? (
                        <p className="text-sm text-gray-600">
                            Your report on this {contentLabel} has been reviewed by our moderators.
                        </p>
                    ) : isPending ? (
                        <p className="text-sm text-gray-600">
                            You have flagged this {contentLabel}. You can remove your flag until a moderator reviews it.
                        </p>
                    ) : (
                        <>
                            <p className="text-sm text-gray-600">
                                Please provide a reason for flagging this {contentLabel}. Your report will be reviewed by our moderators.
                            </p>
                            <Textarea
                                placeholder={`Please explain why you're reporting this ${contentLabel}...`}
                                className="min-h-[120px] resize-none"
                                value={reason}
                                onChange={(e) => setReason(e.target.value)}
                                disabled={isSubmitting}
                            />
                        </>
                    )}
                    {capMessage && (
                        <p className="text-sm text-gray-600">{capMessage}</p>
                    )}
                </div>

                <DialogFooter>
                    <Button
                        variant="outline"
                        onClick={() => onOpenChange(false)}
                        disabled={isSubmitting}
                    >
                        Cancel
                    </Button>
                    {isReviewed ? (
                        <Button variant="outline" disabled style={DISABLED_BUTTON_STYLE}>
                            Reviewed
                        </Button>
                    ) : isPending ? (
                        <Button
                            onClick={handleRemove}
                            disabled={isSubmitting || capMessage !== null}
                        >
                            {isSubmitting ? "Removing..." : "Remove flag"}
                        </Button>
                    ) : (
                        <Button
                            onClick={handleSubmit}
                            disabled={isSubmitting || capMessage !== null}
                        >
                            {isSubmitting ? "Submitting..." : "Submit Report"}
                        </Button>
                    )}
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};

export default FlagModal;
