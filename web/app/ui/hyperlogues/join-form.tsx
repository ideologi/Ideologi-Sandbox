"use client";

import { useState, useEffect } from "react";
import { useFormStatus } from "react-dom";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { joinHyperlogue } from "@/app/lib/actions/hyperlogue";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/use-toast";
import { HyperlogueState } from "@/app/lib/defination";
import { Loader2, PlusIcon } from "lucide-react";
import { HyperlogueType, SupportedToken } from "@/db/schema";
import { JoinHyperlogue, type JoinHyperlogueForm } from "@/app/lib/defination";
import { useFundWallet, usePrivy } from "@privy-io/react-auth";
import { encodeFunctionData, erc20Abi, formatEther, formatUnits } from "viem";
import { estimateUserOperationFeeWei } from "@/app/lib/userOpGas";
import { chain } from "@/app/lib/client";
import InPageNav from "../InPageNav";
import { HyperlogueHeader } from "@/components/HyperlogueHeader";
import { Label } from "@/components/ui/label";
import { hlAddress } from "@/app/lib/constants";
import { useSmartWallets } from "@privy-io/react-auth/smart-wallets";
import { useUnsponsoredSmartAccount } from "@/app/hooks/useUnsponsoredSmartAccount";
import RichTextEditor from "@/components/editor/RichTextEditor";
import TransactionProvider from "@/components/TransactionProvider";
import { activityEvents, ACTIVITY_EVENTS } from "@/app/lib/events";
import { markInsightSubmitted } from "@/app/lib/notifications/helpers";
import { getTransactionErrorMessage, isInsufficientEthError } from "@/app/lib/errorHelpers";
import { showInsufficientEthError } from "@/components/ui/insufficient-eth-dialog";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  validateJoinPreconditions,
  fetchHyperlogueDetails,
  calculateTokenAmounts,
  validateSubmissionTiming,
  getComplianceSignature,
  checkEthBalance,
  getParticipantPlatformFee,
  JOIN_GAS_HEADROOM_WEI,
  checkUserAlreadyJoined,
  prepareContractData,
  handlePostTransactionOperations,
} from "./join-form-utils";

type FundingContext = { shortfall: string; current: string; required: string };

function getFundingMessage({ shortfall, current, required }: FundingContext): string {
  return `You need ${shortfall} ETH to cover joining fees. Current balance: ${parseFloat(current).toFixed(6)} ETH. Required balance: ${required} ETH. Please add funds to your wallet and try again.`;
}

export default function Form({
  hyperlogueId,
  hyperlogue,
  hasAlreadyJoined = false,
  tokens,
}: {
  hyperlogueId: string;
  hyperlogue: HyperlogueType;
  hasAlreadyJoined?: boolean;
  tokens: SupportedToken[];
}) {
  const form = useForm<JoinHyperlogueForm>({
    resolver: zodResolver(JoinHyperlogue),
    defaultValues: {
      title: "",
      description: "",
    },
  });

  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = form;

  const joinHyperlogueWithId = joinHyperlogue.bind(null, hyperlogueId);
  const [isAlreadyJoined, setIsAlreadyJoined] = useState(hasAlreadyJoined);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  // Check if maximum participants reached
  const isMaxParticipantsReached =
    hyperlogue.maxParticipants &&
    hyperlogue.participantCount &&
    hyperlogue.participantCount >= hyperlogue.maxParticipants;
  const router = useRouter();
  const [requiredTotalAmount, setRequiredTotalAmount] = useState<bigint>(0n);
  const [fundingContext, setFundingContext] = useState<FundingContext | null>(null);
  const [isWaitingForFunding, setIsWaitingForFunding] = useState(false);
  const [pendingFormData, setPendingFormData] = useState<JoinHyperlogueForm | null>(null);
  const [pendingSendTransaction, setPendingSendTransaction] =
    useState<any>(null);
  const searchParams = useSearchParams();
  const contributionParam = searchParams.get("contribution");

  // Add cleanup timeout for abandoned funding flows
  const [fundingTimeout, setFundingTimeout] = useState<NodeJS.Timeout | null>(null);

  const { fundWallet } = useFundWallet({
    onUserExited(v) {
      setIsWaitingForFunding(false);

      // Clear timeout when user exits
      if (fundingTimeout) {
        clearTimeout(fundingTimeout);
        setFundingTimeout(null);
      }

      if (v && v.balance && requiredTotalAmount > 0n) {
        // Check if user has sufficient balance for total required amount (gas fees + contribution costs)
        if (v.balance >= requiredTotalAmount) {
          // Retry the transaction with the updated balance
          if (pendingFormData && pendingSendTransaction) {
            toast({
              title: "Funding Complete",
              description:
                "Wallet funded successfully. Retrying transaction...",
            });
            // Small delay to allow balance updates to propagate
            setTimeout(() => {
              handleJoinWithTransaction(
                pendingSendTransaction,
                pendingFormData,
              );
            }, 1000);
          }
        } else {
          toast({
            title: "Insufficient Funding",
            description: getFundingMessage({
              shortfall: formatEther(requiredTotalAmount - v.balance),
              current: formatEther(v.balance),
              required: formatEther(requiredTotalAmount),
            }),
            variant: "destructive",
          });
          setIsSubmitting(false);
          setPendingFormData(null);
          setPendingSendTransaction(null);
        }
      } else {
        // User exited without funding
        toast({
          title: "Funding Cancelled",
          description: fundingContext
            ? getFundingMessage(fundingContext)
            : "Transaction cancelled. Please fund your wallet to continue.",
          variant: "destructive",
        });
        setIsSubmitting(false);
        setPendingFormData(null);
        setPendingSendTransaction(null);
      }
    },
  });

  // Cleanup timeout on unmount to prevent memory leaks
  useEffect(() => {
    return () => {
      if (fundingTimeout) {
        clearTimeout(fundingTimeout);
      }
    };
  }, [fundingTimeout]);

  const { user } = usePrivy();
  const { pending } = useFormStatus();
  const { client } = useSmartWallets();
  const { getClient: getWalletClient } = useUnsponsoredSmartAccount();

  // Check if user has already joined this hyperlogue
  useEffect(() => {
    async function checkUserJoined() {
      if (user?.id && hyperlogueId && !hasAlreadyJoined) {
        const joined = isAlreadyJoined;
        setIsAlreadyJoined(joined);
      }
    }

    checkUserJoined();
  }, [user?.id, hyperlogueId, hasAlreadyJoined]);

  const handleJoinWithTransaction = async (
    sendTransaction: any,
    data: JoinHyperlogueForm,
  ) => {
    setIsSubmitting(true);

    // Early validation checks
    const preconditionCheck = validateJoinPreconditions(
      isAlreadyJoined,
      Boolean(isMaxParticipantsReached),
      isWaitingForFunding,
      client
    );

    if (!preconditionCheck.isValid) {
      toast({
        title: "Cannot Join",
        description: preconditionCheck.error,
        variant: "destructive",
      });
      setIsSubmitting(false);
      return;
    }

    // Additional safety check for TypeScript
    if (!client?.account?.address) {
      toast({
        title: "Wallet Connection Error",
        description: "Please ensure your wallet is connected and try again.",
        variant: "destructive",
      });
      setIsSubmitting(false);
      return;
    }

    try {
      // Fetch hyperlogue details from contract
      const hyperlogueDetails = await fetchHyperlogueDetails(hyperlogue.id as string);
      const { agencyFeePercentage, submissionStartTime, submissionEndTime } = hyperlogueDetails;

      // Calculate token amounts and fees
      const tokenCalculation = calculateTokenAmounts(
        hyperlogue,
        hyperlogueDetails,
        contributionParam,
        tokens
      );

      const {
        participationFee,
        tokensToSend,
        needsTokenApproval,
        tokenData,
        formattedContributionFee,
        formattedBaseContribution,
      } = tokenCalculation;

      const isUnfunded = hyperlogue.hyperlogueType === "free" || hyperlogueDetails.hyperlogueType === 1;

      // Check submission timing
      const timingValidation = validateSubmissionTiming(submissionStartTime, submissionEndTime);
      if (!timingValidation.isValid) {
        toast({
          title: timingValidation.error?.includes("not started")
            ? "Submission Period Not Started"
            : "Submission Period Ended",
          description: timingValidation.error || "Timing validation failed",
          variant: "destructive",
        });
        setIsSubmitting(false);

        // Redirect to main hyperlogue page after showing the toast
        setTimeout(() => {
          window.location.href = `/hyperlogues/${hyperlogue.id}`;
        }, 3000);
        return;
      }

      // Get compliance signature
      const { signature, deadline: signatureDeadline } = await getComplianceSignature(
        client.account.address,
        hyperlogue.id
      );

      // Check if user has already joined according to contract
      const alreadyJoined = await checkUserAlreadyJoined(hyperlogue.id, client.account.address);
      if (alreadyJoined) {
        toast({
          title: "Already Joined",
          description: "You have already joined this hyperlogue according to the contract.",
          variant: "destructive",
        });
        setIsSubmitting(false);
        return;
      }

      const contractData = prepareContractData(
        hyperlogue.id as string,
        tokensToSend,
        signature,
        signatureDeadline,
        isUnfunded
      );
      const platformFee = await getParticipantPlatformFee(hyperlogueDetails.hyperlogueType);
      const walletClient = await getWalletClient();

      // The wallet pays its own gas, so the balance must cover the platform fee plus the network fee.
      let networkFee = JOIN_GAS_HEADROOM_WEI;
      try {
        networkFee = await estimateUserOperationFeeWei(walletClient, [
          ...(needsTokenApproval && tokenData
            ? [{
                to: tokenData.address as `0x${string}`,
                data: encodeFunctionData({
                  abi: erc20Abi,
                  functionName: "approve",
                  args: [hlAddress as `0x${string}`, tokensToSend],
                }),
              }]
            : []),
          { to: hlAddress as `0x${string}`, data: contractData, value: platformFee },
        ]);
      } catch (error) {
        console.error("Failed to estimate the network fee", error);
      }

      if (client?.account?.address) {
        const balanceCheck = await checkEthBalance(
          client.account.address,
          platformFee,
          networkFee
        );

        if (!balanceCheck.hasSufficientBalance) {
          // Don't proceed if already waiting for funding to avoid multiple funding windows
          if (isWaitingForFunding) {
            console.log("Already waiting for funding, ignoring duplicate request");
            return;
          }

          // Store pending transaction details for retry after funding
          setPendingFormData(data);
          setPendingSendTransaction(sendTransaction);
          setRequiredTotalAmount(balanceCheck.requiredAmount);
          setIsWaitingForFunding(true);

          // Set timeout to cleanup abandoned funding flows (5 minutes)
          const timeout = setTimeout(() => {
            if (isWaitingForFunding) {
              setIsWaitingForFunding(false);
              setIsSubmitting(false);
              setPendingFormData(null);
              setPendingSendTransaction(null);
              setFundingTimeout(null);
              toast({
                title: "Funding Timeout",
                description: "Funding process timed out. Please try again.",
                variant: "destructive",
              });
            }
          }, 300000); // 5 minutes

          setFundingTimeout(timeout);

          setFundingContext({
            shortfall: formatEther(balanceCheck.requiredAmount - balanceCheck.currentBalance),
            current: balanceCheck.formattedBalance,
            required: balanceCheck.formattedRequired,
          });

          // Invoke fundWallet with the required amount
          fundWallet({
            address: client.account.address,
            options: {
              chain: chain,
              amount: balanceCheck.formattedRequired,
            },
          });

          return;
        }
      }

      // Use the new transaction system
      const result = await sendTransaction(walletClient, {
        // Token approval (if needed) - only for funded hyperlogues with actual token amounts
        tokenAddress: needsTokenApproval && tokenData
          ? (tokenData.address as `0x${string}`)
          : undefined,
        tokenAmount: needsTokenApproval ? tokensToSend : undefined,
        tokenSymbol: tokenData?.symbol,
        tokenDecimals: tokenData?.decimals,

        // Contract interaction
        contractAddress: hlAddress as `0x${string}`,
        contractData,
        contractValue: platformFee,

        // Display details with contribution fee
        description: "Joining hyperlogue",
        contribution: isUnfunded ? undefined : formattedBaseContribution,
        contributionFee: isUnfunded ? undefined : formattedContributionFee,
        agencyFee: `${agencyFeePercentage}%`,
        platformFee: isUnfunded ? undefined : formatUnits(platformFee, 18),
        total:
          needsTokenApproval && tokenData
            ? formatUnits(tokensToSend, tokenData.decimals)
            : "0",
        currency: isUnfunded ? "ETH" : tokenData?.symbol || "ETH",
        onSuccess: async (txHash: string) => {
          try {
            // Handle post-transaction operations
            // Convert JoinHyperlogueForm to FormData for legacy compatibility or update helpers
            // Since helpers weren't shown as modified, converting to FormData is safest for now
            const formData = new FormData();
            formData.append("title", data.title);
            formData.append("description", data.description);

            await handlePostTransactionOperations(
              hyperlogue,
              formData,
              data.description,
              isUnfunded ? 0n : participationFee,
              formattedContributionFee,
              formatUnits(platformFee, 18),
              hyperlogueDetails.payoutToken,
              tokens,
              txHash
            );

            // Mark insight as submitted to trigger notification
            markInsightSubmitted();

            toast({
              title: "Success!",
              description: "Successfully joined hyperlogue!",
            });

            // Emit event to refresh the activity timer
            activityEvents.emit(ACTIVITY_EVENTS.HYPERLOGUE_JOINED);

            // Navigate to activity page with submitted flag
            router.push("/activity?submitted=true");
          } catch (error) {
            console.error("Error in server-side operations:", error);
            toast({
              title: "Warning",
              description:
                "Transaction successful but server operations failed. Please contact support.",
              variant: "destructive",
            });
          } finally {
            setIsSubmitting(false);
          }
        },
        onError: (error: Error) => {
          console.error("Transaction failed:", error);
          if (isInsufficientEthError(error)) {
            showInsufficientEthError();
          } else {
            toast({
              title: "Transaction Failed",
              description: getTransactionErrorMessage(error),
              variant: "destructive",
            });
          }
          setIsSubmitting(false);
        },
      });

      if (!result.success) {
        console.error("Transaction failed:", result.error);
      }
    } catch (error) {
      console.error("Error in join process:", error);
      if (isInsufficientEthError(error)) {
        showInsufficientEthError();
      } else {
        toast({
          title: "Error",
          description: getTransactionErrorMessage(error),
          variant: "destructive",
        });
      }
      setIsSubmitting(false);
    }
  };

  return (
    <TransactionProvider>
      {(sendTransaction) => (
        <form
          onSubmit={handleSubmit((data) => handleJoinWithTransaction(sendTransaction, data))}
        >
          <div className="w-full flex items-center border-b border-gray-200 justify-between">
            <InPageNav title="Create Insight" backUrl="/hyperlogues" />
            <Button
              className="mx-4"
              type="submit"
              disabled={
                (isSubmitting ||
                  isAlreadyJoined ||
                  isMaxParticipantsReached ||
                  isWaitingForFunding ||
                  !client ||
                  !client.account?.address) as boolean
              }
            >
              {!client || !client.account?.address ? (
                <span className="text-gray-500">Connect Wallet</span>
              ) : isSubmitting ? (
                <>
                  <Loader2 className="animate-spin mr-2 h-4 w-4" />
                  <span className="hidden md:block">
                    {isWaitingForFunding
                      ? "Waiting for Funding..."
                      : "Processing..."}
                  </span>
                </>
              ) : isAlreadyJoined ? (
                <span className="text-gray-500">Already Submitted</span>
              ) : isMaxParticipantsReached ? (
                <span className="text-gray-500">Hyperlogue Full</span>
              ) : isWaitingForFunding ? (
                <>
                  <Loader2 className="animate-spin mr-2 h-4 w-4" />
                  <span className="hidden md:block">
                    Waiting for Funding...
                  </span>
                </>
              ) : (
                <>
                  <span className="hidden md:block">Submit Insight</span>
                  <PlusIcon className="block md:hidden h-5 md:ml-4" />
                </>
              )}
            </Button>
          </div>

          <div className="pr-4 py-4 md:px-6 md:py-6 ">
            <HyperlogueHeader
              title={hyperlogue.title}
              subtitle={hyperlogue.description || "No description provided"}
              authorImage={
                hyperlogue.user.profilePictureUrl ||
                "/assets/default_profile.svg"
              }
              authorId={hyperlogue.user?.privyId || ""}
              stats={{
                participants: hyperlogue.participantCount || 0,
                crowdfund: hyperlogue.entranceFee
                  ? `${hyperlogue.entranceFee} ${hyperlogue.payoutTokenSymbol ?? ""}`.trim()
                  : "Free",
                completionDate: hyperlogue.submissionDeadline
                  ? new Date(hyperlogue.submissionDeadline).getTime()
                  : 0,
              }}
              truncateDescription={true}
            />
            <div className="my-4 max-w-6xl space-y-4 pl-12">
              <Label htmlFor="title" className="text-xl font-semibold">
                Create a title that stands out as much as the description of
                your insight!
                <span className="text-red-500">*</span>
              </Label>
              <div className="relative mt-2 rounded-md">
                <div className="relative">
                  <Input
                    id="title"
                    type="text"
                    placeholder="Title"
                    aria-describedby="title-error"
                    {...register("title")}
                  />
                </div>
                <Label className="text-sm font-normal text-[#6B7280]">
                  Enter a descriptive title for your insight
                </Label>
              </div>

              <div id="title-error" aria-live="polite" aria-atomic="true">
                {errors.title && (
                  <p className="mt-2 text-sm text-red-500">
                    {errors.title.message}
                  </p>
                )}
              </div>

              <div className="mt-6">
                <Label htmlFor="description" className="text-xl font-semibold">
                  Description
                  <span className="text-red-500">*</span>
                </Label>
                <div className="mt-2">
                  <Controller
                    name="description"
                    control={control}
                    render={({ field }) => (
                      <RichTextEditor
                        value={field.value}
                        onChange={field.onChange}
                        className="min-h-[200px] w-full border border-gray-200 rounded-md"
                      />
                    )}
                  />
                </div>
                <Label className="text-sm font-normal text-[#6B7280]">
                  Provide a detailed description of your insight
                </Label>
              </div>

              <div id="description-error" aria-live="polite" aria-atomic="true">
                {errors.description && (
                  <p className="mt-2 text-sm text-red-500">
                    {errors.description.message}
                  </p>
                )}
              </div>
            </div>
          </div>
        </form>
      )}
    </TransactionProvider>
  );
}
