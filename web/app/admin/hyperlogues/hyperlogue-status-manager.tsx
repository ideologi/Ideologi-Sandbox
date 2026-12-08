"use client";

import { useState } from "react";
import { usePrivy } from "@privy-io/react-auth";
import { useSmartWallets } from "@privy-io/react-auth/smart-wallets";
import { useUnsponsoredSmartAccount } from "@/app/hooks/useUnsponsoredSmartAccount";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { HyperlogueStatus } from "@/app/lib/types/hyperlogue";
import { publicClient } from "@/app/lib/client";
import { HyperLogue_ABI, HyperLogue_ADDRESS } from "@/app/lib/contract";
import { encodeFunctionData, parseEventLogs } from "viem";

interface HyperlogueStatusManagerProps {
  hyperlogueId: string;
  submissionDeadline?: string;
  onStatusUpdate: (id: string, status: HyperlogueStatus, rejectTxHash?: `0x${string}`) => Promise<void>;
  children: (props: {
    handleApprove: (e: React.FormEvent) => void;
    handleReject: (e: React.FormEvent) => void;
    isProcessing: boolean;
  }) => React.ReactNode;
}

export function HyperlogueStatusManager({
  hyperlogueId,
  submissionDeadline,
  onStatusUpdate,
  children,
}: HyperlogueStatusManagerProps) {
  const [isProcessing, setIsProcessing] = useState(false);
  const { authenticated } = usePrivy();
  const { client } = useSmartWallets();
  const { getClient: getWalletClient } = useUnsponsoredSmartAccount();
  const { toast } = useToast();

  const handleApprove = async (e: React.FormEvent) => {
    e.preventDefault();

    // Check if submission deadline has passed
    let deadline: Date | null = null;
    try {
      deadline = submissionDeadline ? new Date(submissionDeadline) : null;
    } catch {}

    const now = new Date();
    if (deadline && !isNaN(deadline.getTime()) && deadline <= now) {
      toast({
        title: "Submission deadline has passed",
        description: "This hyperlogue will be processed automatically.",
        variant: "default",
      });
      return;
    }

    setIsProcessing(true);
    try {
      // For approval, we only need to update the database status
      await onStatusUpdate(hyperlogueId, HyperlogueStatus.PUBLISHED);

      toast({
        title: "Success",
        description: "Hyperlogue approved successfully",
        variant: "default",
      });
    } catch (error) {
      console.error("Error approving hyperlogue:", error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to approve hyperlogue",
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReject = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!authenticated || !client) {
      toast({
        title: "Authentication required",
        description: "Please connect your wallet to perform this action",
        variant: "destructive",
      });
      return;
    }

    if (!client.account) {
      toast({
        title: "Wallet account required",
        description: "Please ensure your wallet is properly connected",
        variant: "destructive",
      });
      return;
    }

    setIsProcessing(true);
    try {
      // First, check if we need to reject on-chain
      let needsOnChainRejection = false;

      try {
        // Get hyperlogue data from contract
        const hyperlogue = await publicClient.readContract({
          address: HyperLogue_ADDRESS as `0x${string}`,
          abi: HyperLogue_ABI,
          functionName: "getHyperlogue",
          args: [hyperlogueId as string],
        });

        const currentTime = new Date();
        let submissionStartTime: Date | undefined;

        try {
          // Convert BigInt timestamp to Date (assuming it's in seconds)
          submissionStartTime = new Date(Number(hyperlogue.submissionStartTime) * 1000);
        } catch (error) {
          console.error("Failed to parse submission start time", error);
        }

        // Check if current time is before submission start time
        if (submissionStartTime && currentTime < submissionStartTime) {
          needsOnChainRejection = true;
        }
      } catch (error) {
        console.error("Error fetching hyperlogue data:", error);
        // Continue with database update even if we can't check contract state
      }

      // Perform on-chain rejection if needed
      let rejectTxHash: `0x${string}` | undefined;
      if (needsOnChainRejection) {
        try {
          const callData = encodeFunctionData({
            abi: HyperLogue_ABI,
            functionName: "rejectHyperlogue",
            args: [hyperlogueId as string],
          });

          const walletClient = await getWalletClient();

          // Execute the contract call using user's wallet
          const txHash = await walletClient.sendTransaction({
            calls: [{
              to: HyperLogue_ADDRESS as `0x${string}`,
              data: callData as `0x${string}`,
            }],
          });
          const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash });

          const rejected = parseEventLogs({
            abi: HyperLogue_ABI,
            eventName: "HyperlogueRejected",
            logs: receipt.logs.filter(
              (log) => log.address.toLowerCase() === HyperLogue_ADDRESS.toLowerCase()
            ),
          }).length > 0;

          if (!rejected) {
            throw new Error(`Rejection transaction ${txHash} did not reject the hyperlogue`);
          }

          rejectTxHash = txHash;
          toast({
            title: "On-chain rejection confirmed",
            variant: "default",
          });
        } catch (contractError) {
          console.error("Error rejecting hyperlogue on-chain:", contractError);
          toast({
            title: "Warning",
            description: "On-chain rejection failed, but database will be updated",
            variant: "default",
          });
          // Continue with database update even if on-chain rejection fails
        }
      }

      // Update database status
      await onStatusUpdate(hyperlogueId, HyperlogueStatus.REJECTED, rejectTxHash);

      toast({
        title: "Success",
        description: "Hyperlogue rejected successfully",
        variant: "default",
      });
    } catch (error) {
      console.error("Error rejecting hyperlogue:", error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to reject hyperlogue",
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <>
      {children({
        handleApprove,
        handleReject,
        isProcessing,
      })}
    </>
  );
}
