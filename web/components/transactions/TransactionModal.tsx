"use client";

import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
  DialogClose,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Loader2, CheckCircle2, XCircle } from "lucide-react";
import { TransactionStep, TransactionDetails } from "@/app/hooks/useTransaction";
import { getTransactionErrorMessage } from "@/app/lib/errorHelpers";
import Image from "next/image";

interface TransactionModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  step: TransactionStep;
  details: TransactionDetails;
  onApprove: () => Promise<string>;
  onSend: () => Promise<string>;
  onComplete?: () => void;
  onError?: (error: Error) => void;
}

export const TransactionModal = ({
  open,
  onOpenChange,
  step,
  details,
  onApprove,
  onSend,
  onComplete,
  onError,
}: TransactionModalProps) => {
  const [status, setStatus] = useState<
    "idle" | "pending" | "success" | "error"
  >("idle");
  const [error, setError] = useState<string | null>(null);

  // Reset status when step changes
  useEffect(() => {
    setStatus("idle");
    setError(null);
  }, [step]);

  // Reset status when modal opens for a new transaction
  useEffect(() => {
    if (open) {
      setStatus("idle");
      setError(null);
    }
  }, [open]);

  const handleAction = async () => {
    setStatus("pending");
    setError(null);
    try {
      if (step === "approve") {
        await onApprove();
      } else {
        await onSend();
      }
      setStatus("success");
    } catch (err: any) {
      setStatus("error");
      const userFriendlyMessage = getTransactionErrorMessage(err);
      setError(userFriendlyMessage);
      if (onError) onError(err);
    }
  };

  const actionLabel = step === "approve" ? "Approve Token" : "Send Transaction";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <div className="flex items-center space-x-2 sm:space-x-4 lg:justify-between lg:w-2/5 w-full ">
            <Image
              src={"/assets/logo.svg"}
              alt="logo"
              width={132}
              height={60}
              priority={true}
              className="w-fit h-10 hidden sm:flex"
            />
              <Image
                src={"/assets/logo_without_name.svg"}
                alt="logo"
                width={132}
                height={60}
                priority={true}
                className="w-10 h-10 flex sm:hidden"
              />
          </div>
          <DialogTitle>
            {step === "approve"
              ? "Approve Token Spending"
              : "Send Transaction"}
          </DialogTitle>
          <DialogDescription>
            {step === "approve"
              ? "Allow the contract to spend your tokens before proceeding."
              : "Review the transaction details and confirm to proceed."}
          </DialogDescription>
        </DialogHeader>
        <div className="my-4">
          <h4 className="font-semibold mb-2">Transaction Details</h4>
          <div className="flex flex-col gap-1 text-sm">
            {/* Financial details section */}
            <div className="mb-2">
              {details.amount && details.amount !== "0" && (
                <div className="flex justify-between">
                  <span>Base Amount</span>
                  <span>
                    {details.amount} {details.tokenSymbol}
                  </span>
                </div>
              )}
              {details.contribution && (
                <div className="flex justify-between">
                  <span>Contribution</span>
                  <span>
                    {details.contribution} {details.tokenSymbol}
                  </span>
                </div>
              )}
              {details.amountFiat && (
                <div className="flex justify-between">
                  <span>Fiat Equivalent</span>
                  <span>{details.amountFiat}</span>
                </div>
              )}
              {details.rewardAmount && (
                <div className="flex justify-between">
                  <span>Reward Amount</span>
                  <span>{details.rewardAmount} {details.tokenSymbol}</span>
                </div>
              )}
              {details.contributionFee && (
                <div className="flex justify-between">
                  <span>Contribution Fee</span>
                  <span>{details.contributionFee} {details.tokenSymbol}</span>
                </div>
              )}
              {details.agencyFee && details.hyperlogueType !== "free" && (
                <div className="flex justify-between">
                  <span>Initiator Commission</span>
                  <span>{parseFloat(details.agencyFee)}%</span>
                </div>
              )}
              {details.platformFee && (
                <div className="flex justify-between">
                  <span>Platform Fee</span>
                  <span>{details.platformFee} ETH</span>
                </div>
              )}
              {details.additionalParticipantFee && details.additionalParticipantFee !== "0" && (
                <div className="flex justify-between">
                  <span>Additional Participant Fee</span>
                  <span>{details.additionalParticipantFee} ETH</span>
                </div>
              )}
              {details.gasFee && details.gasFee !== "0" && (
                <div className="flex justify-between">
                  <span>Network fee</span>
                  <span>{details.gasFee} ETH</span>
                </div>
              )}
              {details.total && details.total !== "0" && (
                <div className="flex justify-between font-bold mt-2 pt-2">
                  <span>Total</span>
                  <span>
                    {details.total} {details.currency}
                  </span>
                </div>
              )}
            </div>

            {/* Technical details section */}
            <div className="pt-2 mt-2">
              <div className="flex justify-between">
                <span>Contract</span>
                <span title={details.spender}>{formatAddress(details.spender)}</span>
              </div>
              {/* Only show token address if it's different from the contract address */}
              {details.tokenAddress && details.tokenAddress !== details.spender && (
                <div className="flex justify-between">
                  <span>Token</span>
                  <span title={details.tokenAddress}>{formatAddress(details.tokenAddress)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Network</span>
                <span>{details.network}</span>
              </div>
              {details.estimatedFee && (
                <div className="flex justify-between">
                  <span>Estimated fee</span>
                  <span>{details.estimatedFee}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Your wallet</span>
                <span>{formatAddress(details.wallet)}</span>
              </div>
            </div>
          </div>
        </div>
        <div className="my-4 min-h-[32px] flex items-center">
          {status === "pending" && (
            <span className="flex items-center gap-2 text-blue-600">
              <Loader2 className="animate-spin w-5 h-5" />
              Processing transaction...
            </span>
          )}
          {status === "success" && (
            <span className="flex items-center gap-2 text-green-600">
              <CheckCircle2 className="w-5 h-5" />
              Transaction successful!
            </span>
          )}
          {status === "error" && (
            <span className="flex items-center gap-2 text-red-600">
              <XCircle className="w-5 h-5" />
              {error}
            </span>
          )}
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline" disabled={status === "pending"}>
              Cancel
            </Button>
          </DialogClose>
          <Button
            onClick={handleAction}
            disabled={status === "pending" || status === "success"}
          >
            {status === "pending" ? (
              <span className="flex items-center gap-2">
                <Loader2 className="animate-spin w-4 h-4" />
                {actionLabel}
              </span>
            ) : (
              actionLabel
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

const formatAddress = (address: string): string => {
  return `${address.slice(0, 6)}...${address.slice(-4)}`
}

export default TransactionModal;
