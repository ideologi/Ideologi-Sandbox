/**
 * Custom hook for handling the complex hyperlogue publishing logic
 *
 * This hook handles:
 * - Contract data preparation
 * - Transaction configuration
 * - Publishing workflow
 * - Error handling and validation
 */

import { UseFormReturn } from "react-hook-form";
import { useToast } from "@/components/ui/use-toast";
import { useSmartWallets } from "@privy-io/react-auth/smart-wallets";
import { useUnsponsoredSmartAccount } from "@/app/hooks/useUnsponsoredSmartAccount";
import { SupportedToken } from "@/db/schema";
import { HyperlogueCategory } from "@/app/lib/constants";
import { getMinimumMaxParticipantsForType } from "../utils";
import { publicClient } from "@/app/lib/client";
import { HyperLogue_ABI } from "@/app/lib/contract";
import { hlAddress } from "@/app/lib/constants";
import { parseUnits, encodeFunctionData, formatUnits, zeroAddress, erc20Abi } from "viem";
import {
  CurrencyResolutionError,
  calculateFundedPrizeTotal,
  resolveCurrency,
} from "@/app/lib/currency";
import { activityEvents, ACTIVITY_EVENTS } from "@/app/lib/events";
import { getTransactionErrorMessage, isInsufficientEthError } from "@/app/lib/errorHelpers";
import { showInsufficientEthError } from "@/components/ui/insufficient-eth-dialog";
import { estimateUserOperationFeeWei } from "@/app/lib/userOpGas";
import { JOIN_GAS_HEADROOM_WEI, checkEthBalance } from "@/app/ui/hyperlogues/join-form-utils";
import {
  combineDateTime,
  combineToTimestamp,
  logger,
  transactionLogger,
} from "../utils";
import { HyperlogueFormData } from "@/app/lib/types/hyperlogue";
import {getCsrfHeaders} from "@/app/lib/client/csrf";
import { getChain } from "@/app/wagmiConfig";
import type { PublishedTransactionAmounts } from "@/app/services/hyperlogue/hyperlogueService";

interface UsePublishHyperlogueParams {
  form: UseFormReturn<HyperlogueFormData>;
  settings: any;
  supportedTokens: SupportedToken[];
  publishHyperlogue: (
    customId?: string,
    txHash?: string,
    transactionAmounts?: PublishedTransactionAmounts,
  ) => Promise<string>;
  hasAgreedToLicense: boolean;
  setLicenseDialogOpen: (open: boolean) => void;
  minimumMaxParticipants: { funded: number; unfunded: number; tokenExchange: number };
}

interface UsePublishHyperlogueReturn {
  handlePublish: (sendTransaction: any) => Promise<boolean>;
}

export const usePublishHyperlogue = ({
  form,
  settings,
  supportedTokens,
  publishHyperlogue,
  hasAgreedToLicense,
  setLicenseDialogOpen,
  minimumMaxParticipants,
}: UsePublishHyperlogueParams): UsePublishHyperlogueReturn => {
  const { toast } = useToast();
  const { client } = useSmartWallets();
  const { getClient: getWalletClient } = useUnsponsoredSmartAccount();

  const handlePublish = async (sendTransaction: any): Promise<boolean> => {
    if (!hasAgreedToLicense) {
      setLicenseDialogOpen(true);
      return false;
    }

    const formData = form.getValues();

    // Validate minimum max participants based on hyperlogue type
    const currentTypeMinimum = getMinimumMaxParticipantsForType(
      minimumMaxParticipants,
      formData.hyperlogueType
    );

    if (formData.maxParticipants < currentTypeMinimum) {
      const typeDisplayName = formData.hyperlogueType === "crowdfund" ? "Crowdfunded" :
                             formData.hyperlogueType === "token_exchange" ? "Token Exchange" : "Free";

      toast({
        title: "Invalid Maximum Participants",
        description: `${typeDisplayName} hyperlogues require at least ${currentTypeMinimum} maximum participants. You have ${formData.maxParticipants}.`,
        variant: "destructive",
      });
      return false;
    }

    if (!client) {
      toast({
        title: "Privy client not initialized",
        variant: "destructive",
      });
      return false;
    }

    try {
      transactionLogger.info("Starting hyperlogue publication process");

      // Generate a random ID first
      const id = crypto.randomUUID();
      transactionLogger.info("Generated hyperlogue ID", { id });

      // Get the minimum offset required by the contract first (tuple per hyperlogue type)
      const minOffsetTuple = (await publicClient.readContract({
        address: hlAddress as `0x${string}`,
        abi: HyperLogue_ABI,
        functionName: "getMinOffsetForSubmissionStart",
        args: [],
      })) as any;
      // we'll determine hyperlogueType soon; temporarily store tuple and select after hyperlogueType is set
      let minOffsetForSubmissionStart = 0;

      const submissionEndTime = combineDateTime(
        formData.schedule.submissionPeriod.date,
        formData.schedule.submissionPeriod.time,
      );
      const maxReleaseTime = combineDateTime(
        formData.schedule.insightPublishing.date,
        formData.schedule.insightPublishing.time,
      );

      // Get the appropriate token based on hyperlogue type
      const selectedToken =
        formData.hyperlogueType === HyperlogueCategory.TOKEN_EXCHANGE
          ? supportedTokens.find(
              (token) => token.id === formData.financials.initiatorToken,
            )
          : supportedTokens.find(
              (token) => token.id === formData.financials.token,
            );

      // Get the appropriate amounts based on hyperlogue type
      const initiatorContributionAmount =
        formData.hyperlogueType === HyperlogueCategory.TOKEN_EXCHANGE
          ? formData.financials.initiatorContribution || "0"
          : formData.financials.initiatorContribution || "0";

      const participationContributionAmount =
        formData.hyperlogueType === HyperlogueCategory.TOKEN_EXCHANGE
          ? formData.financials.participationContributionAmount || "0"
          : formData.financials.participationContribution || "0";

      const initiatorAmount = parseUnits(
        initiatorContributionAmount,
        selectedToken?.decimals || 0,
      );

      // For token exchange, we need to get the participation token for entrance amount
      const participationToken =
        formData.hyperlogueType === HyperlogueCategory.TOKEN_EXCHANGE
          ? supportedTokens.find(
              (token) => token.id === formData.financials.participationToken,
            )
          : selectedToken;

      // Prize and participation tokens must be supported ERC20 tokens
      if (formData.hyperlogueType !== HyperlogueCategory.FREE) {
        try {
          resolveCurrency(selectedToken?.address, supportedTokens);
          if (formData.hyperlogueType === HyperlogueCategory.TOKEN_EXCHANGE) {
            resolveCurrency(participationToken?.address, supportedTokens);
          }
        } catch (error) {
          transactionLogger.error("Token resolution failed", { error });
          toast({
            title: "Invalid Token",
            description:
              error instanceof CurrencyResolutionError
                ? error.message
                : "The selected token could not be verified.",
            variant: "destructive",
          });
          return false;
        }
      }

      const entranceAmount = parseUnits(
        participationContributionAmount,
        participationToken?.decimals || 0,
      );

      const feeTuple = await publicClient.readContract({
        address: hlAddress as `0x${string}`,
        abi: HyperLogue_ABI,
        functionName: "getContributionFeePercentage",
        args: [],
      }) as any;

      // Determine hyperlogue type based on form data
      const hyperlogueType =
        formData.hyperlogueType === HyperlogueCategory.FREE
          ? 1 // Unfunded
          : formData.hyperlogueType === HyperlogueCategory.TOKEN_EXCHANGE
            ? 2 // TokenExchange
            : 0; // Funded (crowdfund)

      // Now select minOffset based on hyperlogue type
      minOffsetForSubmissionStart = Number(
        hyperlogueType === 0
          ? (minOffsetTuple?.fundedOffset ?? (Array.isArray(minOffsetTuple) ? minOffsetTuple[0] : 0))
          : hyperlogueType === 1
            ? (minOffsetTuple?.unfundedOffset ?? (Array.isArray(minOffsetTuple) ? minOffsetTuple[1] : 0))
            : (minOffsetTuple?.tokenExchangeOffset ?? (Array.isArray(minOffsetTuple) ? minOffsetTuple[2] : 0))
      );

      const contributionFeePercentage = BigInt(
        hyperlogueType === 2
          ? (feeTuple?.tokenExchangeFee ?? (Array.isArray(feeTuple) ? feeTuple[1] : 0))
          : (feeTuple?.fundedFee ?? (Array.isArray(feeTuple) ? feeTuple[0] : 0))
      );

      // Calculate submission start time using the contract's minimum offset (+ 35s safety margin)
      const contractMinMs = (minOffsetForSubmissionStart + 35) * 1000;
      const submissionStartTime = Math.floor(
        (new Date().getTime() + contractMinMs) / 1000,
      );

      // Calculate reward claim date for token exchange hyperlogues
      const rewardClaimDate =
        formData.hyperlogueType === HyperlogueCategory.TOKEN_EXCHANGE &&
        formData.schedule.tokenRedemption
          ? combineToTimestamp(
              formData.schedule.tokenRedemption.date,
              formData.schedule.tokenRedemption.time,
            )
          : 0; // 0 for non-token-exchange hyperlogues

      const hyperlogueData = {
        hyperlogueType: hyperlogueType,
        creator: client.account.address as `0x${string}`,
        payoutToken: (formData.hyperlogueType === HyperlogueCategory.FREE
          ? zeroAddress
          : selectedToken?.address) as `0x${string}`,
        payoutAmount:
          formData.hyperlogueType === HyperlogueCategory.FREE
            ? 0n
            : initiatorAmount,
        agencyFee: 0n, // Will be calculated by contract
        contributionFee: 0n, // Will be calculated by contract
        submissionStartTime: submissionStartTime,
        submissionEndTime: submissionEndTime,
        maxReleaseTimeByAgent: maxReleaseTime,
        participantFee:
          formData.hyperlogueType === HyperlogueCategory.FREE
            ? 0n
            : entranceAmount,
        minimumParticipants: formData.minParticipants,
        agencyFeePercentage: Number(formData.financials.agencyFee) * 100, // Convert percentage to basis points (10% -> 1000)
        contributionFeePercentage: 0, // Will be set by contract
        contributionFeesClaimed: false,
        agencyFeesClaimed: false,
        maxParticipants: formData.maxParticipants,
        // Token Exchange specific fields
        participantToken: (formData.hyperlogueType ===
        HyperlogueCategory.TOKEN_EXCHANGE
          ? participationToken?.address || zeroAddress
          : zeroAddress) as `0x${string}`,
        rewardClaimDate: rewardClaimDate,
      };

      // Validate token exchange requirements
      if (formData.hyperlogueType === HyperlogueCategory.TOKEN_EXCHANGE) {
        if (
          !hyperlogueData.participantToken ||
          hyperlogueData.participantToken === zeroAddress
        ) {
          transactionLogger.error(
            "Token Exchange: Participant token is required",
            {}
          );
          toast({
            title: "Missing Participant Token",
            description:
              "Token exchange hyperlogues require a participant token to be selected.",
            variant: "destructive",
          });
          return false;
        }

        if (hyperlogueData.participantToken === hyperlogueData.payoutToken) {
          transactionLogger.error(
            "Token Exchange: Participant and payout tokens must be different",
            {}
          );
          toast({
            title: "Invalid Token Configuration",
            description:
              "Participant token and payout token must be different for token exchange hyperlogues.",
            variant: "destructive",
          });
          return false;
        }

        if (hyperlogueData.rewardClaimDate === 0) {
          transactionLogger.error(
            "Token Exchange: Reward claim date is required",
            {}
          );
          toast({
            title: "Missing Reward Claim Date",
            description:
              "Token exchange hyperlogues require a token redemption date to be set.",
            variant: "destructive",
          });
          return false;
        }

        if (
          hyperlogueData.rewardClaimDate <= hyperlogueData.maxReleaseTimeByAgent
        ) {
          transactionLogger.error(
            "Token Exchange: Reward claim date must be after max release time",
            {}
          );
          const maxReleaseDate = new Date(
            hyperlogueData.maxReleaseTimeByAgent * 1000,
          );
          const rewardClaimDateObj = new Date(
            hyperlogueData.rewardClaimDate * 1000,
          );
          toast({
            title: "Invalid Reward Claim Date",
            description: `Token redemption date (${rewardClaimDateObj.toLocaleString()}) must be after the insight publishing date (${maxReleaseDate.toLocaleString()}).`,
            variant: "destructive",
          });
          return false;
        }
      }

      // Create signature data — send the full hyperlogue struct
      const signatureData = {
        id: id,
        hyperlogue: {
          ...hyperlogueData,
          // Serialize BigInt values to strings for JSON
          payoutAmount: hyperlogueData.payoutAmount.toString(),
          agencyFee: hyperlogueData.agencyFee.toString(),
          contributionFee: hyperlogueData.contributionFee.toString(),
          participantFee: hyperlogueData.participantFee.toString(),
        },
      };

      // Get signature from API
      const signatureResponse = await fetch("/api/hyperlogue/signature", {
        method: "POST",
        headers: {
          ...getCsrfHeaders(),
          "Content-Type": "application/json",
        },
        body: JSON.stringify(signatureData),
      });

      if (!signatureResponse.ok) {
        const errorData = await signatureResponse.json();
        toast({
          title: "Signature API error",
          description: errorData.error || signatureResponse.statusText,
          variant: "destructive",
        });
        return false;
      }

      const signatureResult = await signatureResponse.json();
      const signature = signatureResult.signature;
      const signatureDeadline = BigInt(signatureResult.deadline);

      // Get contract fees
      const [agencyFeeThreshold, initiatorFeeTuple] = await Promise.all([
        publicClient.readContract({
          address: hlAddress as `0x${string}`,
          abi: HyperLogue_ABI,
          functionName: "getAgencyFeePercentageThresholdForFundedHyperlogues",
          args: [],
        }) as Promise<bigint>,
        publicClient.readContract({
          address: hlAddress as `0x${string}`,
          abi: HyperLogue_ABI,
          functionName: "getInitiatorPlatformFee",
          args: [],
        }) as Promise<any>,
      ]);

      const initiatorFee = BigInt(
        hyperlogueType === 0
          ? (initiatorFeeTuple?.fundedFee ?? (Array.isArray(initiatorFeeTuple) ? initiatorFeeTuple[0] : 0))
          : hyperlogueType === 1
            ? (initiatorFeeTuple?.unfundedFee ?? (Array.isArray(initiatorFeeTuple) ? initiatorFeeTuple[1] : 0))
            : (initiatorFeeTuple?.tokenExchangeFee ?? (Array.isArray(initiatorFeeTuple) ? initiatorFeeTuple[2] : 0))
      );

      // Check agency fee threshold
      if (hyperlogueData.agencyFeePercentage > Number(agencyFeeThreshold)) {
        transactionLogger.warn("Agency fee might exceed threshold", {
          agencyFee: hyperlogueData.agencyFeePercentage,
          threshold: Number(agencyFeeThreshold),
        });
      }

      // Calculate additional participant fee for unfunded hyperlogues
      let additionalParticipantFee = BigInt(0);
      if (formData.hyperlogueType === HyperlogueCategory.FREE) {
        try {
          const [perParticipantFeeResult, freeParticipantsResult] =
            await Promise.all([
              publicClient.readContract({
                address: hlAddress as `0x${string}`,
                abi: HyperLogue_ABI,
                functionName: "getPerParticipantFeeForUnfundedHyperlogues",
              }),
              publicClient.readContract({
                address: hlAddress as `0x${string}`,
                abi: HyperLogue_ABI,
                functionName: "getFreeParticipantsForUnfundedHyperlogues",
              }),
            ]);

          const perParticipantFee = perParticipantFeeResult as bigint;
          const freeParticipants = Number(freeParticipantsResult);
          const participantsOverFreeLimit = Math.max(
            0,
            formData.maxParticipants - freeParticipants,
          );

          if (participantsOverFreeLimit > 0) {
            additionalParticipantFee =
              BigInt(participantsOverFreeLimit) * perParticipantFee;
          }
        } catch (error) {
          transactionLogger.error(
            "Error calculating unfunded participant fees",
            error,
          );
        }
      }

      const totalInitiatorFee = initiatorFee + additionalParticipantFee;

      // Validate timing constraints
      const currentTime = Math.floor(Date.now() / 1000);
      const minAllowedStartTime =
        currentTime + minOffsetForSubmissionStart + 30; // 30s buffer

      if (Number(hyperlogueData.submissionStartTime) < minAllowedStartTime) {
        transactionLogger.error("Submission start time too early", {
          submissionStartTime: hyperlogueData.submissionStartTime,
          minAllowedStartTime,
          currentTime,
        });
        const requiredStartTime = new Date(minAllowedStartTime * 1000);
        const actualStartTime = new Date(
          Number(hyperlogueData.submissionStartTime) * 1000,
        );
        toast({
          title: "Submission Start Time Too Early",
          description: `Submission start time (${actualStartTime.toLocaleString()}) must be at least ${minOffsetForSubmissionStart} seconds in the future. Required: ${requiredStartTime.toLocaleString()}`,
          variant: "destructive",
        });
        return false;
      }

      // Additional validations
      if (
        Number(hyperlogueData.submissionEndTime) <=
        Number(hyperlogueData.submissionStartTime)
      ) {
        toast({
          title: "Invalid Time Range",
          description: "Submission end time must be after start time",
          variant: "destructive",
        });
        return false;
      }

      if (hyperlogueData.minimumParticipants === 0) {
        toast({
          title: "Invalid Participants",
          description: "Minimum participants cannot be zero",
          variant: "destructive",
        });
        return false;
      }

      if (hyperlogueData.creator === zeroAddress) {
        toast({
          title: "Invalid Creator",
          description: "Creator address cannot be zero address",
          variant: "destructive",
        });
        return false;
      }

      // Calculate contribution fee and amounts
      const contributionFee =
        hyperlogueData.payoutAmount === 0n
          ? 0n
          : (hyperlogueData.payoutAmount * BigInt(contributionFeePercentage)) /
            10000n;

      const tokensToSend = calculateFundedPrizeTotal(
        hyperlogueData.payoutAmount,
        contributionFeePercentage,
      );
      // Format display values
      const formattedContributionFee = selectedToken?.decimals
        ? formatUnits(contributionFee, selectedToken.decimals)
        : "0";

      const formattedInitiatorContribution = selectedToken?.decimals
        ? formatUnits(hyperlogueData.payoutAmount, selectedToken.decimals)
        : "0";

      const formattedInitiatorFee = formatUnits(initiatorFee, 18);

      // Set isPaid to false before transaction
      form.setValue("isPaid", false);

      // Prepare transaction configuration
      const config = {
        tokenAddress:
          hyperlogueData.payoutAmount === 0n
            ? undefined
            : (selectedToken?.address as `0x${string}`),
        tokenAmount: tokensToSend,
        tokenSymbol:
          hyperlogueData.payoutAmount === 0n ? "ETH" : selectedToken?.symbol,
        tokenDecimals:
          hyperlogueData.payoutAmount === 0n ? 18 : selectedToken?.decimals,
        contractAddress: hlAddress as `0x${string}`,
        contractData: (() => {
          return encodeFunctionData({
            abi: HyperLogue_ABI,
            functionName: "createHyperlogue",
            args: [id, signature, tokensToSend, BigInt(signatureDeadline), hyperlogueData],
          });
        })(),
        contractValue: totalInitiatorFee,
        network: getChain().name,
        contribution:
          hyperlogueData.payoutAmount === 0n ? undefined : formattedInitiatorContribution,
        contributionFee:
          hyperlogueData.payoutAmount === 0n ? undefined : formattedContributionFee,
        platformFee: formattedInitiatorFee,
        additionalParticipantFee:
          formData.hyperlogueType === HyperlogueCategory.FREE &&
          additionalParticipantFee > 0n
            ? formatUnits(additionalParticipantFee, 18)
            : undefined,
        agencyFee: `${formData.financials.agencyFee}%`,
        hyperlogueType: formData.hyperlogueType,
        total:
          hyperlogueData.payoutAmount === 0n
            ? formatUnits(totalInitiatorFee, 18)
            : selectedToken?.decimals
              ? formatUnits(tokensToSend, selectedToken.decimals)
              : "0",
        currency:
          hyperlogueData.payoutAmount === 0n ? "ETH" : selectedToken?.symbol,
        onSuccess: async (txHash: string) => {
          try {
            const transactionAmounts: PublishedTransactionAmounts = {
              contributionAmount:
                hyperlogueData.payoutAmount === 0n ? "0" : formattedInitiatorContribution,
              contributionFee:
                hyperlogueData.payoutAmount === 0n ? "0" : formattedContributionFee,
              platformFee: formatUnits(totalInitiatorFee, 18),
            };

            await publishHyperlogue(id, txHash, transactionAmounts);
            toast({ title: "Hyperlogue created successfully!" });
            activityEvents.emit(ACTIVITY_EVENTS.HYPERLOGUE_CREATED);

            transactionLogger.info("Hyperlogue published successfully", {
              id,
              txHash,
              transactionAmounts, // not sensitive data as this is publicly visible on chain
            });
          } catch (err) {
            transactionLogger.error(
              "Transaction succeeded but DB save failed",
              { error: err },
            );
            toast({
              title: "Transaction succeeded but DB save failed",
              variant: "destructive",
            });
          }
        },
        onError: (error: Error) => {
          transactionLogger.error("Transaction failed", { error });
          if (isInsufficientEthError(error)) {
            showInsufficientEthError();
            return;
          }
          const userFriendlyMessage = getTransactionErrorMessage(error);
          toast({
            title: "Transaction failed",
            description: userFriendlyMessage,
            variant: "destructive",
          });
        },
      };

      let walletClient: Awaited<ReturnType<typeof getWalletClient>>;
      try {
        walletClient = await getWalletClient();
      } catch (error) {
        transactionLogger.error("Wallet client unavailable", { error });
        toast({
          title: "Wallet not ready",
          description: getTransactionErrorMessage(error),
          variant: "destructive",
        });
        return false;
      }

      // The wallet pays its own gas, so the balance must cover the platform fee plus the network fee.
      let networkFee = JOIN_GAS_HEADROOM_WEI;
      try {
        networkFee = await estimateUserOperationFeeWei(walletClient, [
          ...(config.tokenAddress
            ? [{
                to: config.tokenAddress,
                data: encodeFunctionData({
                  abi: erc20Abi,
                  functionName: "approve",
                  args: [hlAddress as `0x${string}`, tokensToSend],
                }),
              }]
            : []),
          { to: hlAddress as `0x${string}`, data: config.contractData, value: totalInitiatorFee },
        ]);
      } catch (error) {
        transactionLogger.error("Failed to estimate the network fee", { error });
      }

      try {
        const balanceCheck = await checkEthBalance(
          client.account.address,
          totalInitiatorFee,
          networkFee,
        );

        if (!balanceCheck.hasSufficientBalance) {
          showInsufficientEthError();
          return false;
        }
      } catch (error) {
        transactionLogger.error("ETH balance check failed", { error });
        toast({
          title: "Balance Check Failed",
          description: "Could not verify ETH balance. Please ensure you have sufficient ETH for gas fees and try again.",
          variant: "destructive",
        });
        return false;
      }

      const result = await sendTransaction(walletClient, config);
      return result.success;
    } catch (err) {
      transactionLogger.error("Publication failed", { error: err });
      toast({
        title: "Transaction cancelled or failed",
        variant: "destructive",
      });
      return false;
    }
  };

  return {
    handlePublish,
  };
};
