import "server-only";

import { formatEther } from "viem";
import { publicClient } from "./public-client";
import { HyperLogue_ABI, HyperLogue_ADDRESS } from "../contract";

export const ROLES = {
  DEFAULT_ADMIN_ROLE:
    "0x0000000000000000000000000000000000000000000000000000000000000000",
  MAINTAINER_ROLE:
    "0x339759585899103d2ace64958e37e18ccb0504652c81d4a1b8aa80fe2126ab95",
  MODERATOR_ROLE:
    "0x71f3d55856e4058ed06ee057d79ada615f65cdf5f9ee88181b914225088f834f",
} as const;

export async function hasRole(
  userAddress: string,
  role: string,
): Promise<boolean> {
  try {
    const result = await publicClient.readContract({
      address: HyperLogue_ADDRESS,
      abi: HyperLogue_ABI,
      functionName: "hasRole",
      args: [role as `0x${string}`, userAddress as `0x${string}`],
    } as any);
    return result as boolean;
  } catch (error) {
    console.error("Error checking role:", error);
    return false;
  }
}

export async function getUserPermissions(userAddress: string) {
  const [isAdmin, isMaintainer, isModerator] = await Promise.all([
    hasRole(userAddress, ROLES.DEFAULT_ADMIN_ROLE),
    hasRole(userAddress, ROLES.MAINTAINER_ROLE),
    hasRole(userAddress, ROLES.MODERATOR_ROLE),
  ]);

  return {
    isAdmin,
    isMaintainer,
    isModerator,
    canSetSigner: isAdmin,
    canSetResultPostRelayer: isAdmin,
    canSetTreasury: isAdmin,
    canSetAgencyFeePercentageThreshold: isAdmin,
    canSetMaxTransactionFeePercentage: isAdmin,
    canSetContributionFeePercentage: isMaintainer,
    canSetInitiatorPlatformFee: isMaintainer,
    canSetParticipantPlatformFee: isMaintainer,
    canSetInitiatorPeripheryPlatformFee: isMaintainer,
    canSetFreeParticipantsForUnfundedHyperlogues: isMaintainer,
    canSetPerParticipantFeeForUnfundedHyperlogues: isMaintainer,
    canSetMinOffsetForSubmissionStart: isMaintainer,
    canSetDefaultPostResultsGraceOffset: isMaintainer,
    canSetMaxPostResultsGraceOffset: isMaintainer,
    canSetMinimumMaxParticipants: isMaintainer,
    canSetMaxRewardClaimOffset: isMaintainer,
  };
}

export async function getContractSettings() {
  try {
    const hyperlogueContract = {
      address: HyperLogue_ADDRESS,
      abi: HyperLogue_ABI,
    } as const;

    const results = await publicClient.multicall({
      contracts: [
        { ...hyperlogueContract, functionName: "getContributionFeePercentage" },
        {
          ...hyperlogueContract,
          functionName: "getAgencyFeePercentageThresholdForFundedHyperlogues",
        },
        { ...hyperlogueContract, functionName: "getMaxContributionFeePercentage" },
        { ...hyperlogueContract, functionName: "getInitiatorPlatformFee" },
        { ...hyperlogueContract, functionName: "getParticipantPlatformFee" },
        {
          ...hyperlogueContract,
          functionName: "getInitiatorPeripheryPlatformFee",
        },
        {
          ...hyperlogueContract,
          functionName: "getFreeParticipantsForUnfundedHyperlogues",
        },
        {
          ...hyperlogueContract,
          functionName: "getPerParticipantFeeForUnfundedHyperlogues",
        },
        { ...hyperlogueContract, functionName: "getMinOffsetForSubmissionStart" },
        {
          ...hyperlogueContract,
          functionName: "getDefaultPostResultsGraceOffset",
        },
        { ...hyperlogueContract, functionName: "getMaxPostResultsGraceOffset" },
        { ...hyperlogueContract, functionName: "getMinimumMaxParticipants" },
        {
          ...hyperlogueContract,
          functionName: "getMaxRewardClaimOffsetForTokenExchangeHyperlogues",
        },
        { ...hyperlogueContract, functionName: "getSigner" },
        { ...hyperlogueContract, functionName: "getTreasury" },
        { ...hyperlogueContract, functionName: "getResultPostRelayer" },
      ],
    } as any);

    const [
      contributionFeeTuple,
      agencyFeePercentageThresholdFunded,
      maxContributionFeeTuple,
      initiatorPlatformFeeTuple,
      participantPlatformFeeTuple,
      initiatorPeripheryPlatformFeeTuple,
      freeParticipantsForUnfunded,
      perParticipantFeeForUnfunded,
      minOffsetForSubmissionStartTuple,
      defaultPostResultsGraceOffsetTuple,
      maxPostResultsGraceOffsetTuple,
      minimumMaxParticipantsTuple,
      maxRewardClaimOffsetTokenExchange,
      signer,
      treasury,
      resultPostRelayer,
    ] = results.map((result, index) => {
      if (result.status === "failure") {
        console.error(`Contract call ${index} failed:`, result.error);
        return null;
      }
      return result.result;
    });

    const pick = (tuple: any, i: number, key: string) =>
      BigInt(tuple?.[key] ?? (Array.isArray(tuple) ? tuple[i] : 0));

    const fundedContributionFee = pick(contributionFeeTuple, 0, "fundedFee");
    const tokenExchangeContributionFee = pick(
      contributionFeeTuple,
      1,
      "tokenExchangeFee",
    );

    const fundedInitiatorFee = pick(initiatorPlatformFeeTuple, 0, "fundedFee");
    const unfundedInitiatorFee = pick(
      initiatorPlatformFeeTuple,
      1,
      "unfundedFee",
    );
    const tokenExchangeInitiatorFee = pick(
      initiatorPlatformFeeTuple,
      2,
      "tokenExchangeFee",
    );

    const fundedEntrantFee = pick(participantPlatformFeeTuple, 0, "fundedFee");
    const tokenExchangeEntrantFee = pick(
      participantPlatformFeeTuple,
      1,
      "tokenExchangeFee",
    );

    const fundedPeripheryFee = pick(
      initiatorPeripheryPlatformFeeTuple,
      0,
      "fundedFee",
    );
    const unfundedPeripheryFee = pick(
      initiatorPeripheryPlatformFeeTuple,
      1,
      "unfundedFee",
    );
    const tokenExchangePeripheryFee = pick(
      initiatorPeripheryPlatformFeeTuple,
      2,
      "tokenExchangeFee",
    );

    const fundedMinOffset = Number(
      pick(minOffsetForSubmissionStartTuple, 0, "fundedOffset"),
    );
    const unfundedMinOffset = Number(
      pick(minOffsetForSubmissionStartTuple, 1, "unfundedOffset"),
    );
    const tokenExchangeMinOffset = Number(
      pick(minOffsetForSubmissionStartTuple, 2, "tokenExchangeOffset"),
    );

    const fundedDefaultGrace = Number(
      pick(defaultPostResultsGraceOffsetTuple, 0, "fundedOffset"),
    );
    const unfundedDefaultGrace = Number(
      pick(defaultPostResultsGraceOffsetTuple, 1, "unfundedOffset"),
    );
    const tokenExchangeDefaultGrace = Number(
      pick(defaultPostResultsGraceOffsetTuple, 2, "tokenExchangeOffset"),
    );

    const fundedMaxGrace = Number(
      pick(maxPostResultsGraceOffsetTuple, 0, "fundedOffset"),
    );
    const unfundedMaxGrace = Number(
      pick(maxPostResultsGraceOffsetTuple, 1, "unfundedOffset"),
    );
    const tokenExchangeMaxGrace = Number(
      pick(maxPostResultsGraceOffsetTuple, 2, "tokenExchangeOffset"),
    );

    const fundedMinMaxParticipants = Number(
      pick(minimumMaxParticipantsTuple, 0, "fundedMin"),
    );
    const unfundedMinMaxParticipants = Number(
      pick(minimumMaxParticipantsTuple, 1, "unfundedMin"),
    );
    const tokenExchangeMinMaxParticipants = Number(
      pick(minimumMaxParticipantsTuple, 2, "tokenExchangeMin"),
    );

    const fundedMaxContribution = pick(
      maxContributionFeeTuple,
      0,
      "fundedMax",
    );
    const tokenExchangeMaxContribution = pick(
      maxContributionFeeTuple,
      1,
      "tokenExchangeMax",
    );

    return {
      contributionFeePercentage: {
        funded: Number(fundedContributionFee),
        tokenExchange: Number(tokenExchangeContributionFee),
      },
      agencyFeePercentageThresholdFunded: agencyFeePercentageThresholdFunded
        ? Number(agencyFeePercentageThresholdFunded)
        : 0,
      maxContributionFeePercentage: {
        funded: Number(fundedMaxContribution),
        tokenExchange: Number(tokenExchangeMaxContribution),
      },
      initiatorPlatformFee: {
        funded: formatEther(fundedInitiatorFee),
        unfunded: formatEther(unfundedInitiatorFee),
        tokenExchange: formatEther(tokenExchangeInitiatorFee),
      },
      participantPlatformFee: {
        funded: formatEther(fundedEntrantFee),
        tokenExchange: formatEther(tokenExchangeEntrantFee),
      },
      initiatorPeripheryPlatformFee: {
        funded: formatEther(fundedPeripheryFee),
        unfunded: formatEther(unfundedPeripheryFee),
        tokenExchange: formatEther(tokenExchangePeripheryFee),
      },
      freeParticipantsForUnfundedHyperlogues: freeParticipantsForUnfunded
        ? Number(freeParticipantsForUnfunded)
        : 0,
      perParticipantFeeForUnfundedHyperlogues: perParticipantFeeForUnfunded
        ? formatEther(BigInt(perParticipantFeeForUnfunded.toString()))
        : "0",
      minOffsetForSubmissionStart: {
        funded: fundedMinOffset,
        unfunded: unfundedMinOffset,
        tokenExchange: tokenExchangeMinOffset,
      },
      defaultPostResultsGraceOffset: {
        funded: fundedDefaultGrace,
        unfunded: unfundedDefaultGrace,
        tokenExchange: tokenExchangeDefaultGrace,
      },
      maxPostResultsGraceOffset: {
        funded: fundedMaxGrace,
        unfunded: unfundedMaxGrace,
        tokenExchange: tokenExchangeMaxGrace,
      },
      minimumMaxParticipants: {
        funded: fundedMinMaxParticipants,
        unfunded: unfundedMinMaxParticipants,
        tokenExchange: tokenExchangeMinMaxParticipants,
      },
      maxRewardClaimOffsetTokenExchange: maxRewardClaimOffsetTokenExchange
        ? Number(maxRewardClaimOffsetTokenExchange)
        : 0,
      signer: (signer as string) || "",
      treasury: (treasury as string) || "",
      resultPostRelayer: (resultPostRelayer as string) || "",
    };
  } catch (error) {
    console.error("Error reading contract settings:", error);
    throw new Error("Failed to read contract settings");
  }
}
