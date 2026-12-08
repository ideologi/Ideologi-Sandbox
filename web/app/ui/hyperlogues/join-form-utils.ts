import {
  encodeFunctionData,
  formatUnits,
  parseEther,
  parseUnits,
  formatEther
} from "viem";
import { publicClient } from "@/app/lib/client";
import { HyperLogue_ABI, HyperLogue_ADDRESS } from "@/app/lib/contract";
import { HyperLogue_ABI as hlabi } from "@/app/lib/contract";
import { hlAddress } from "@/app/lib/constants";
import { SupportedToken, HyperlogueType } from "@/db/schema";
import { getCsrfHeaders } from "@/app/lib/client/csrf";
import { parseTokenAmount } from "@/app/lib/utils";
import { resolveCurrency } from "@/app/lib/currency";

// Used when the network fee cannot be quoted, which the bundler often refuses
// for an empty wallet. Covers one join, including first-time account deployment.
export const JOIN_GAS_HEADROOM_WEI = parseEther("0.0001");

// Types for better type safety
export interface JoinValidationResult {
  isValid: boolean;
  error?: string;
}

export interface HyperlogueDetails {
  participantFee: bigint;
  agencyFeePercentage: number;
  hyperlogueType: number;
  payoutToken: string;
  participantToken: string;
  submissionStartTime: bigint;
  submissionEndTime: bigint;
}

export interface TokenCalculation {
  participationFee: bigint;
  expectedFee: bigint;
  tokensToSend: bigint;
  needsTokenApproval: boolean;
  tokenData?: SupportedToken;
  formattedContributionFee: string;
  formattedBaseContribution: string;
}

export interface BalanceCheckResult {
  hasSufficientBalance: boolean;
  currentBalance: bigint;
  requiredAmount: bigint;
  formattedBalance: string;
  formattedRequired: string;
}

// Early validation checks
export function validateJoinPreconditions(
  isAlreadyJoined: boolean,
  isMaxParticipantsReached: boolean,
  isWaitingForFunding: boolean,
  client: any
): JoinValidationResult {
  if (isAlreadyJoined) {
    return { isValid: false, error: "You have already joined this hyperlogue." };
  }

  if (isMaxParticipantsReached) {
    return {
      isValid: false,
      error: "This hyperlogue has reached its maximum number of participants and is no longer accepting new members."
    };
  }

  if (isWaitingForFunding) {
    return {
      isValid: false,
      error: "Please complete the wallet funding process or cancel it before retrying."
    };
  }

  if (!client) {
    return {
      isValid: false,
      error: "Please ensure your wallet is connected and try again."
    };
  }

  if (!client.account?.address) {
    return {
      isValid: false,
      error: "Please check your wallet connection and try again."
    };
  }

  return { isValid: true };
}

// Fetch hyperlogue details from contract
export async function fetchHyperlogueDetails(hyperlogueId: string): Promise<HyperlogueDetails & { contributionFeePercentage: bigint }> {
  const details = await publicClient.readContract({
    address: HyperLogue_ADDRESS as `0x${string}`,
    abi: hlabi,
    functionName: "getHyperlogue",
    args: [hyperlogueId],
  });

  const feeTuple = await publicClient.readContract({
    address: HyperLogue_ADDRESS as `0x${string}`,
    abi: hlabi,
    functionName: "getContributionFeePercentage",
    args: [],
  }) as any;

  // Select fee based on hyperlogue type: 0=Funded, 1=Unfunded, 2=TokenExchange
  const selectedContributionFee: bigint = (() => {
    const fundedFee = BigInt(feeTuple?.fundedFee ?? (Array.isArray(feeTuple) ? feeTuple[0] : 0));
    const tokenExchangeFee = BigInt(feeTuple?.tokenExchangeFee ?? (Array.isArray(feeTuple) ? feeTuple[1] : 0));
    if (details.hyperlogueType === 2) return tokenExchangeFee;
    // For unfunded, contribution is not applied in calculations, but default to funded
    return fundedFee;
  })();

  return {
    participantFee: details.participantFee,
    agencyFeePercentage: details.agencyFeePercentage ? Number(details.agencyFeePercentage) / 100 : 0,
    hyperlogueType: details.hyperlogueType,
    payoutToken: details.payoutToken,
    participantToken: details.participantToken,
    submissionStartTime: BigInt(details.submissionStartTime),
    submissionEndTime: BigInt(details.submissionEndTime),
    contributionFeePercentage: selectedContributionFee,
  };
}

// Calculate token amounts and fees
export function calculateTokenAmounts(
  hyperlogue: HyperlogueType,
  hyperlogueDetails: HyperlogueDetails & { contributionFeePercentage: bigint },
  contributionParam: string | null,
  tokens: SupportedToken[]
): TokenCalculation {
  const { participantFee: contractParticipantFee, hyperlogueType, payoutToken, participantToken } = hyperlogueDetails;

  // Check hyperlogue type
  const isUnfunded = hyperlogue.hyperlogueType === "free" || hyperlogueType === 1;
  const isTokenExchange = hyperlogue.hyperlogueType === "token_exchange" || hyperlogueType === 2;

  let participationFee = isUnfunded ? 0n : contractParticipantFee;
  let tokenData: SupportedToken | undefined;

  // Find token data
  const tokenAddress = isTokenExchange ? participantToken : payoutToken;
  if (!isUnfunded) {
    try {
      tokenData = resolveCurrency(tokenAddress, tokens).token;
    } catch (error) {
      console.error("Token resolution failed:", error);
      throw new Error("Unable to find token configuration for this hyperlogue.");
    }
  }

  // Handle custom contribution amount
  if (contributionParam && tokenData) {
    try {
      const parsedContribution = parseUnits(contributionParam, tokenData.decimals);

      if (parsedContribution >= contractParticipantFee) {
        participationFee = parsedContribution;
      }
      // If less than minimum, use minimum (already set above)
    } catch (error) {
      console.error("Error parsing contribution amount:", error);
      // Use minimum participation fee as fallback
    }
  }

  const expectedFee = isUnfunded ? 0n : (participationFee * hyperlogueDetails.contributionFeePercentage) / 10000n;
  const tokensToSend = isUnfunded ? 0n : participationFee + expectedFee;

  const needsTokenApproval = !isUnfunded && tokensToSend > 0n;

  const formattedContributionFee = isUnfunded
    ? "0"
    : tokenData
      ? formatUnits(expectedFee, tokenData.decimals)
      : "0";

  const formattedBaseContribution = isUnfunded
    ? "0"
    : tokenData
      ? formatUnits(participationFee, tokenData.decimals)
      : "0";

  return {
    participationFee,
    expectedFee,
    tokensToSend,
    needsTokenApproval,
    tokenData,
    formattedContributionFee,
    formattedBaseContribution,
  };
}

// Check submission timing
export function validateSubmissionTiming(
  submissionStartTime: bigint,
  submissionEndTime: bigint
): JoinValidationResult {
  const currentTimestamp = BigInt(Math.floor(Date.now() / 1000));

  if (currentTimestamp < submissionStartTime) {
    return {
      isValid: false,
      error: "The submission period for this hyperlogue has not started yet."
    };
  }

  if (currentTimestamp > submissionEndTime) {
    return {
      isValid: false,
      error: "The submission period for this hyperlogue has ended."
    };
  }

  return { isValid: true };
}

// Get compliance signature
export async function getComplianceSignature(
  userAddress: string,
  hyperlogueId: string
): Promise<{ signature: string; deadline: bigint }> {


  const complianceResponse = await fetch("/api/compliance", {
    method: "POST",
    headers: {
      ...getCsrfHeaders(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      user: userAddress,
      hyperlogueId,
    }),
  }).then((res) => res.json());

  return {
    signature: complianceResponse.signature,
    deadline: BigInt(complianceResponse.deadline),
  };
}

// ETH platform fee sent with the join call: 0 = Funded, 1 = Unfunded, 2 = TokenExchange
export async function getParticipantPlatformFee(hyperlogueType: number): Promise<bigint> {
  if (hyperlogueType !== 0 && hyperlogueType !== 2) {
    return 0n;
  }

  const feeTuple = await publicClient.readContract({
    address: hlAddress as `0x${string}`,
    abi: hlabi,
    functionName: "getParticipantPlatformFee",
    args: [],
  }) as any;

  return hyperlogueType === 2
    ? BigInt(feeTuple?.tokenExchangeFee ?? (Array.isArray(feeTuple) ? feeTuple[1] : 0))
    : BigInt(feeTuple?.fundedFee ?? (Array.isArray(feeTuple) ? feeTuple[0] : 0));
}

// Check user's ETH balance covers the platform fee plus the network fee
export async function checkEthBalance(
  userAddress: string,
  platformFee: bigint,
  networkFee: bigint
): Promise<BalanceCheckResult> {
  const balance = await publicClient.getBalance({
    address: userAddress as `0x${string}`,
  });

  const totalRequired = platformFee + networkFee;

  const hasSufficientBalance = balance >= totalRequired;

  return {
    hasSufficientBalance,
    currentBalance: balance,
    requiredAmount: totalRequired,
    formattedBalance: formatEther(balance),
    formattedRequired: formatEther(totalRequired),
  };
}

// Check if user already joined according to contract
export async function checkUserAlreadyJoined(
  hyperlogueId: string,
  userAddress: string
): Promise<boolean> {
  try {
    const participants = await publicClient.readContract({
      address: HyperLogue_ADDRESS as `0x${string}`,
      abi: hlabi,
      functionName: "getParticipants",
      args: [hyperlogueId],
    }) as `0x${string}`[];

    return participants.some(
      (addr) => addr.toLowerCase() === userAddress.toLowerCase()
    );
  } catch (error) {
    console.log("Could not check participants:", error);
    return false; // Assume not joined if we can't check
  }
}

// Prepare contract call data
export function prepareContractData(
  hyperlogueId: string,
  tokensToSend: bigint,
  signature: string,
  deadline: bigint,
  isUnfunded: boolean
): `0x${string}` {
  return encodeFunctionData({
    abi: HyperLogue_ABI,
    functionName: "joinHyperlogue",
    args: [
      hyperlogueId,
      isUnfunded ? 0n : tokensToSend ? BigInt(tokensToSend) : 0n,
      signature as `0x${string}`,
      BigInt(deadline),
    ],
  });
}

// Handle server-side operations after successful transaction
export async function handlePostTransactionOperations(
  hyperlogue: HyperlogueType,
  formData: FormData,
  description: string,
  contribution: bigint,
  contributionFee: string,
  platformFee: string,
  payoutToken: string,
  tokens: SupportedToken[],
  txHash: string
): Promise<void> {
  const response = await fetch("/api/hyperlogue/join", {
    method: "POST",
    headers: {
      ...getCsrfHeaders(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      hyperlogueId: hyperlogue.id,
      hyperlogueTitle: hyperlogue.title,
      formData: {
        title: formData.get("title"),
        description: description,
      },
      transactionAmount: contribution
        ? parseTokenAmount(contribution.toString(), payoutToken, tokens)
        : "0",
      contributionFee,
      platformFee,
      txHash: txHash,
    }),
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.error || "Failed to complete server-side operations");
  }
}
