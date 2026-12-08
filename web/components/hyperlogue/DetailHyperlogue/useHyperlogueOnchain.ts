"use client";

import { useState, useEffect } from "react";
import { publicClient } from "@/app/lib/client";
import { HyperLogue_ABI, HyperLogue_ADDRESS } from "@/app/lib/contract";
import { zeroAddress, encodeFunctionData, formatUnits } from "viem";
import { SupportedToken } from "@/db/schema";
import { parseTokenAmount } from "@/app/lib/utils";
import { HyperlogueCategory } from "@/app/lib/constants";
import { useTokenManager } from "@/app/hooks/useTokenManager";
import { usePrivy } from "@privy-io/react-auth";
import { useSmartWallets } from "@privy-io/react-auth/smart-wallets";
import { useUnsponsoredSmartAccount } from "@/app/hooks/useUnsponsoredSmartAccount";
import { isInsufficientEthError } from "@/app/lib/errorHelpers";
import { showInsufficientEthError } from "@/components/ui/insufficient-eth-dialog";
import { useToast } from "@/app/hooks/use-toast";
import { getCsrfHeaders } from "@/app/lib/client/csrf";
import { useRouter } from "next/navigation";
import { getChain } from "@/app/wagmiConfig";

interface UseHyperlogueOnchainProps {
  hyperlogue: any;
  tokens: SupportedToken[];
}

export const useHyperlogueOnchain = ({ hyperlogue, tokens }: UseHyperlogueOnchainProps) => {
  const [transactionFeePercentage, setTransactionFeePercentage] = useState<string>("2");
  const [isZeroAddress, setIsZeroAddress] = useState<boolean>(false);
  const [agencyFeePercentage, setAgencyFeePercentage] = useState<number>(0);
  const [isPayoutLoading, setIsPayoutLoading] = useState(true);
  const [payoutAmount, setPayoutAmount] = useState<string | undefined>(hyperlogue?.payoutAmount?.toString());
  const [payoutToken, setPayoutToken] = useState<string | undefined>("");
  const [participantFee, setParticipantFee] = useState<string | undefined>("");

  const { handleAuthError, isAuthReady } = useTokenManager();
  const { user: privyUser } = usePrivy();
  const { client } = useSmartWallets();
  const { getClient: getWalletClient } = useUnsponsoredSmartAccount();
  const { toast } = useToast();
  const router = useRouter();

  const getHyperlogueOnchainDetails = async () => {
    if (!hyperlogue) return;

    setIsPayoutLoading(true);

    const contractDetails = {
      address: HyperLogue_ADDRESS as `0x${string}`,
      abi: HyperLogue_ABI,
    };

    const detailsCall = {
      functionName: "getHyperlogue" as const,
      args: [hyperlogue.id] as const,
    };

    const feePercentageCall = {
      functionName: "getContributionFeePercentage" as const,
      args: [] as const,
    };

    try {
      const results = await publicClient.multicall({
        contracts: [
          { ...contractDetails, ...detailsCall },
          { ...contractDetails, ...feePercentageCall },
        ],
      });

      if (results && results[1].status === 'success') {
        const feePercentage = (Number(results[1].result)).toString();
        setTransactionFeePercentage(feePercentage);

        if (results[0].result && results[0].result.payoutToken) {
          setPayoutAmount(parseTokenAmount(results[0].result.payoutAmount.toString(), results[0].result.payoutToken, tokens).toString() || "0");
          setPayoutToken(results[0].result.payoutToken);
        }
      }

      if (results &&
        results[0].status === 'success' &&
        results[0].result &&
        results[0].result.payoutToken === zeroAddress) {
        setIsZeroAddress(true);
      }

      const agencyFeePercentage = Number(results[0].result?.agencyFeePercentage);
      setAgencyFeePercentage(agencyFeePercentage);
      const participantFee = Number(results[0].result?.participantFee);
      setParticipantFee(participantFee.toString());
      setIsPayoutLoading(false);

      return results;
    } catch (error) {
      console.error("Error getting hyperlogue onchain details", error);
      setIsPayoutLoading(false);
    }
  };

  const calculateIncreaseMaxParticipantsFee = async (newMaxParticipants: number) => {
    try {
      const contractDetails = {
        address: HyperLogue_ADDRESS as `0x${string}`,
        abi: HyperLogue_ABI,
      };

      const baseFeeResult = await publicClient.readContract({
        ...contractDetails,
        functionName: 'getInitiatorPeripheryPlatformFee',
      }) as readonly [bigint, bigint, bigint];

      // Extract unfunded fee (index 1) for FREE hyperlogues
      const baseFee = baseFeeResult[1];

      let additionalFee = BigInt(0);

      if (hyperlogue?.hyperlogueType === HyperlogueCategory.FREE) {
        try {
          const perParticipantFeeResult = await publicClient.readContract({
            ...contractDetails,
            functionName: 'getPerParticipantFeeForUnfundedHyperlogues',
          });

          const freeParticipantsResult = await publicClient.readContract({
            ...contractDetails,
            functionName: 'getFreeParticipantsForUnfundedHyperlogues',
          });

          const perParticipantFee = perParticipantFeeResult as bigint;
          const freeParticipants = Number(freeParticipantsResult);

          const currentMax = hyperlogue?.maxParticipants || 0;

          const newParticipantsOverFreeLimit = Math.max(0, newMaxParticipants - freeParticipants);
          const currentParticipantsOverFreeLimit = Math.max(0, currentMax - freeParticipants);
          const additionalParticipantsOverLimit = newParticipantsOverFreeLimit - currentParticipantsOverFreeLimit;

          if (additionalParticipantsOverLimit > 0) {
            additionalFee = BigInt(additionalParticipantsOverLimit) * perParticipantFee;
          }
        } catch (error) {
          console.error('Error calculating unfunded participant fees:', error);
        }
      }

      const totalFee = baseFee + additionalFee;
      return totalFee;
    } catch (error) {
      console.error('Error calculating fees:', error);
      throw error;
    }
  };

  const handleMaxParticipantsUpdate = async (sendTransaction: any, maxParticipants: number) => {
    if (!hyperlogue?.id || !isAuthReady() || !client || !privyUser?.wallet?.address) return;

    try {
      const totalFee = await calculateIncreaseMaxParticipantsFee(maxParticipants);

      let baseFee = BigInt(0);
      let additionalParticipantFee = BigInt(0);

      if (hyperlogue?.hyperlogueType === HyperlogueCategory.FREE) {
        const contractDetails = {
          address: HyperLogue_ADDRESS as `0x${string}`,
          abi: HyperLogue_ABI,
        };

        const peripheryFees = await publicClient.readContract({
          ...contractDetails,
          functionName: 'getInitiatorPeripheryPlatformFee',
        }) as readonly [bigint, bigint, bigint];

        // Extract unfunded fee (index 1) for FREE hyperlogues
        baseFee = peripheryFees[1];

        additionalParticipantFee = totalFee - baseFee;
      } else {
        baseFee = totalFee;
      }

      const config = {
        contractAddress: HyperLogue_ADDRESS as `0x${string}`,
        contractData: encodeFunctionData({
          abi: HyperLogue_ABI,
          functionName: 'increaseMaxParticipants',
          args: [hyperlogue.id, maxParticipants],
        }),
        contractValue: totalFee,
        description: "Increasing max participants",
        network: getChain().name,
        displayAmount: "0",
        platformFee: formatUnits(baseFee, 18),
        additionalParticipantFee: hyperlogue?.hyperlogueType === HyperlogueCategory.FREE && additionalParticipantFee > 0
          ? formatUnits(additionalParticipantFee, 18)
          : undefined,
        total: formatUnits(totalFee, 18),
        currency: "ETH",
        hyperlogueType: hyperlogue?.hyperlogueType,
        tokenAddress: undefined,
        tokenAmount: undefined,
        tokenSymbol: undefined,
        tokenDecimals: undefined,
      };

      const walletClient = await getWalletClient();
      const result = await sendTransaction(walletClient, config);

      if (result.success) {
        toast({
          title: "Success",
          description: "Max participants updated successfully",
        });

        await fetch('/api/hyperlogue/update-details', {
          method: 'PATCH',
          headers: {
            ...getCsrfHeaders(),
            'Content-Type': 'application/json',
          },
          credentials: 'include',
          body: JSON.stringify({
            hyperlogueId: hyperlogue.id,
            maxParticipants: maxParticipants
          }),
        });

        router.refresh();
        return true;
      } else if (isInsufficientEthError(result.error)) {
        showInsufficientEthError();
        return false;
      } else {
        toast({
          title: "Transaction Failed",
          description: "Failed to update max participants",
          variant: "destructive",
        });
        return false;
      }
    } catch (error) {
      console.error("Error updating max participants:", error);
      if (isInsufficientEthError(error)) {
        showInsufficientEthError();
        return false;
      }
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to update max participants",
        variant: "destructive",
      });
      return false;
    }
  };

  useEffect(() => {
    getHyperlogueOnchainDetails();
  }, [hyperlogue?.id]);

  return {
    transactionFeePercentage,
    isZeroAddress,
    agencyFeePercentage,
    isPayoutLoading,
    payoutAmount,
    payoutToken,
    participantFee,
    handleMaxParticipantsUpdate,
    calculateIncreaseMaxParticipantsFee,
  };
};
