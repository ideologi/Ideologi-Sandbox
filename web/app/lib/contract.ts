import { env } from "@/env";
import { Abi, Address } from "viem";

export const HyperLogue_ADDRESS =
  env.NEXT_PUBLIC_HYPERLOGUE_CONTRACT_ADDRESS as Address;

export const HyperLogue_ABI = [
  { type: "constructor", inputs: [], stateMutability: "nonpayable" },
  {
    type: "function",
    name: "DEFAULT_ADMIN_ROLE",
    inputs: [],
    outputs: [{ name: "", type: "bytes32", internalType: "bytes32" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "UPGRADE_INTERFACE_VERSION",
    inputs: [],
    outputs: [{ name: "", type: "string", internalType: "string" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "VERSION",
    inputs: [],
    outputs: [{ name: "", type: "string", internalType: "string" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "claimEth",
    inputs: [],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "claimFeesFromHyperlogue",
    inputs: [{ name: "id", type: "string", internalType: "string" }],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "claimFromHyperlogue",
    inputs: [
      { name: "id", type: "string", internalType: "string" },
      { name: "amount", type: "uint256", internalType: "uint256" },
      { name: "proof", type: "bytes32[]", internalType: "bytes32[]" },
      { name: "toAddress", type: "address", internalType: "address" },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "createHyperlogue",
    inputs: [
      { name: "id", type: "string", internalType: "string" },
      { name: "signature", type: "bytes", internalType: "bytes" },
      {
        name: "tokenAmountToSend",
        type: "uint256",
        internalType: "uint256",
      },
      {
        name: "signatureDeadline",
        type: "uint256",
        internalType: "uint256",
      },
      {
        name: "hyperlogue",
        type: "tuple",
        internalType: "struct Hyperlogue",
        components: [
          {
            name: "hyperlogueType",
            type: "uint8",
            internalType: "enum HyperlogueType",
          },
          { name: "creator", type: "address", internalType: "address" },
          {
            name: "payoutToken",
            type: "address",
            internalType: "address",
          },
          {
            name: "payoutAmount",
            type: "uint256",
            internalType: "uint256",
          },
          {
            name: "agencyFee",
            type: "uint256",
            internalType: "uint256",
          },
          {
            name: "contributionFee",
            type: "uint256",
            internalType: "uint256",
          },
          {
            name: "submissionStartTime",
            type: "uint48",
            internalType: "uint48",
          },
          {
            name: "submissionEndTime",
            type: "uint48",
            internalType: "uint48",
          },
          {
            name: "maxReleaseTimeByAgent",
            type: "uint48",
            internalType: "uint48",
          },
          {
            name: "participantFee",
            type: "uint256",
            internalType: "uint256",
          },
          {
            name: "minimumParticipants",
            type: "uint32",
            internalType: "uint32",
          },
          {
            name: "agencyFeePercentage",
            type: "uint32",
            internalType: "uint32",
          },
          {
            name: "contributionFeePercentage",
            type: "uint32",
            internalType: "uint32",
          },
          {
            name: "contributionFeesClaimed",
            type: "bool",
            internalType: "bool",
          },
          {
            name: "agencyFeesClaimed",
            type: "bool",
            internalType: "bool",
          },
          {
            name: "maxParticipants",
            type: "uint32",
            internalType: "uint32",
          },
          {
            name: "participantToken",
            type: "address",
            internalType: "address",
          },
          {
            name: "rewardClaimDate",
            type: "uint48",
            internalType: "uint48",
          },
        ],
      },
    ],
    outputs: [],
    stateMutability: "payable",
  },
  {
    type: "function",
    name: "eip712Domain",
    inputs: [],
    outputs: [
      { name: "fields", type: "bytes1", internalType: "bytes1" },
      { name: "name", type: "string", internalType: "string" },
      { name: "version", type: "string", internalType: "string" },
      { name: "chainId", type: "uint256", internalType: "uint256" },
      {
        name: "verifyingContract",
        type: "address",
        internalType: "address",
      },
      { name: "salt", type: "bytes32", internalType: "bytes32" },
      {
        name: "extensions",
        type: "uint256[]",
        internalType: "uint256[]",
      },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getAgencyFeePercentageThresholdForFundedHyperlogues",
    inputs: [],
    outputs: [{ name: "", type: "uint256", internalType: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getContributionFeePercentage",
    inputs: [],
    outputs: [
      { name: "fundedFee", type: "uint32", internalType: "uint32" },
      {
        name: "tokenExchangeFee",
        type: "uint32",
        internalType: "uint32",
      },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getCreateHyperlogueDigest",
    inputs: [
      { name: "id", type: "string", internalType: "string" },
      {
        name: "hyperlogue",
        type: "tuple",
        internalType: "struct Hyperlogue",
        components: [
          {
            name: "hyperlogueType",
            type: "uint8",
            internalType: "enum HyperlogueType",
          },
          { name: "creator", type: "address", internalType: "address" },
          {
            name: "payoutToken",
            type: "address",
            internalType: "address",
          },
          {
            name: "payoutAmount",
            type: "uint256",
            internalType: "uint256",
          },
          {
            name: "agencyFee",
            type: "uint256",
            internalType: "uint256",
          },
          {
            name: "contributionFee",
            type: "uint256",
            internalType: "uint256",
          },
          {
            name: "submissionStartTime",
            type: "uint48",
            internalType: "uint48",
          },
          {
            name: "submissionEndTime",
            type: "uint48",
            internalType: "uint48",
          },
          {
            name: "maxReleaseTimeByAgent",
            type: "uint48",
            internalType: "uint48",
          },
          {
            name: "participantFee",
            type: "uint256",
            internalType: "uint256",
          },
          {
            name: "minimumParticipants",
            type: "uint32",
            internalType: "uint32",
          },
          {
            name: "agencyFeePercentage",
            type: "uint32",
            internalType: "uint32",
          },
          {
            name: "contributionFeePercentage",
            type: "uint32",
            internalType: "uint32",
          },
          {
            name: "contributionFeesClaimed",
            type: "bool",
            internalType: "bool",
          },
          {
            name: "agencyFeesClaimed",
            type: "bool",
            internalType: "bool",
          },
          {
            name: "maxParticipants",
            type: "uint32",
            internalType: "uint32",
          },
          {
            name: "participantToken",
            type: "address",
            internalType: "address",
          },
          {
            name: "rewardClaimDate",
            type: "uint48",
            internalType: "uint48",
          },
        ],
      },
      { name: "deadline", type: "uint256", internalType: "uint256" },
    ],
    outputs: [{ name: "", type: "bytes32", internalType: "bytes32" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getDefaultPostResultsGraceOffset",
    inputs: [],
    outputs: [
      { name: "fundedOffset", type: "uint48", internalType: "uint48" },
      {
        name: "unfundedOffset",
        type: "uint48",
        internalType: "uint48",
      },
      {
        name: "tokenExchangeOffset",
        type: "uint48",
        internalType: "uint48",
      },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getFreeParticipantsForUnfundedHyperlogues",
    inputs: [],
    outputs: [{ name: "", type: "uint32", internalType: "uint32" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getHyperlogue",
    inputs: [{ name: "id", type: "string", internalType: "string" }],
    outputs: [
      {
        name: "",
        type: "tuple",
        internalType: "struct Hyperlogue",
        components: [
          {
            name: "hyperlogueType",
            type: "uint8",
            internalType: "enum HyperlogueType",
          },
          { name: "creator", type: "address", internalType: "address" },
          {
            name: "payoutToken",
            type: "address",
            internalType: "address",
          },
          {
            name: "payoutAmount",
            type: "uint256",
            internalType: "uint256",
          },
          {
            name: "agencyFee",
            type: "uint256",
            internalType: "uint256",
          },
          {
            name: "contributionFee",
            type: "uint256",
            internalType: "uint256",
          },
          {
            name: "submissionStartTime",
            type: "uint48",
            internalType: "uint48",
          },
          {
            name: "submissionEndTime",
            type: "uint48",
            internalType: "uint48",
          },
          {
            name: "maxReleaseTimeByAgent",
            type: "uint48",
            internalType: "uint48",
          },
          {
            name: "participantFee",
            type: "uint256",
            internalType: "uint256",
          },
          {
            name: "minimumParticipants",
            type: "uint32",
            internalType: "uint32",
          },
          {
            name: "agencyFeePercentage",
            type: "uint32",
            internalType: "uint32",
          },
          {
            name: "contributionFeePercentage",
            type: "uint32",
            internalType: "uint32",
          },
          {
            name: "contributionFeesClaimed",
            type: "bool",
            internalType: "bool",
          },
          {
            name: "agencyFeesClaimed",
            type: "bool",
            internalType: "bool",
          },
          {
            name: "maxParticipants",
            type: "uint32",
            internalType: "uint32",
          },
          {
            name: "participantToken",
            type: "address",
            internalType: "address",
          },
          {
            name: "rewardClaimDate",
            type: "uint48",
            internalType: "uint48",
          },
        ],
      },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getHyperlogueAmountPaid",
    inputs: [
      { name: "id", type: "string", internalType: "string" },
      { name: "participant", type: "address", internalType: "address" },
    ],
    outputs: [{ name: "", type: "uint256", internalType: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getHyperloguePayoutSum",
    inputs: [{ name: "id", type: "string", internalType: "string" }],
    outputs: [{ name: "", type: "uint256", internalType: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getHyperlogueRoot",
    inputs: [{ name: "id", type: "string", internalType: "string" }],
    outputs: [{ name: "", type: "bytes32", internalType: "bytes32" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getInitiatorPeripheryPlatformFee",
    inputs: [],
    outputs: [
      { name: "fundedFee", type: "uint96", internalType: "uint96" },
      { name: "unfundedFee", type: "uint96", internalType: "uint96" },
      {
        name: "tokenExchangeFee",
        type: "uint96",
        internalType: "uint96",
      },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getInitiatorPlatformFee",
    inputs: [],
    outputs: [
      { name: "fundedFee", type: "uint96", internalType: "uint96" },
      { name: "unfundedFee", type: "uint96", internalType: "uint96" },
      {
        name: "tokenExchangeFee",
        type: "uint96",
        internalType: "uint96",
      },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getJoinHyperlogueDigest",
    inputs: [
      { name: "id", type: "string", internalType: "string" },
      { name: "user", type: "address", internalType: "address" },
      { name: "deadline", type: "uint256", internalType: "uint256" },
    ],
    outputs: [{ name: "", type: "bytes32", internalType: "bytes32" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getMaxContributionFeePercentage",
    inputs: [],
    outputs: [
      { name: "fundedMax", type: "uint256", internalType: "uint256" },
      {
        name: "tokenExchangeMax",
        type: "uint256",
        internalType: "uint256",
      },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getMaxPostResultsGraceOffset",
    inputs: [],
    outputs: [
      { name: "fundedOffset", type: "uint48", internalType: "uint48" },
      {
        name: "unfundedOffset",
        type: "uint48",
        internalType: "uint48",
      },
      {
        name: "tokenExchangeOffset",
        type: "uint48",
        internalType: "uint48",
      },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getMaxRewardClaimOffsetForTokenExchangeHyperlogues",
    inputs: [],
    outputs: [{ name: "", type: "uint48", internalType: "uint48" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getMerkleRootDigest",
    inputs: [
      { name: "id", type: "string", internalType: "string" },
      { name: "merkleRoot", type: "bytes32", internalType: "bytes32" },
    ],
    outputs: [{ name: "", type: "bytes32", internalType: "bytes32" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getMinOffsetForSubmissionStart",
    inputs: [],
    outputs: [
      { name: "fundedOffset", type: "uint32", internalType: "uint32" },
      {
        name: "unfundedOffset",
        type: "uint32",
        internalType: "uint32",
      },
      {
        name: "tokenExchangeOffset",
        type: "uint32",
        internalType: "uint32",
      },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getMinimumMaxParticipants",
    inputs: [],
    outputs: [
      { name: "fundedMin", type: "uint32", internalType: "uint32" },
      { name: "unfundedMin", type: "uint32", internalType: "uint32" },
      {
        name: "tokenExchangeMin",
        type: "uint32",
        internalType: "uint32",
      },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getParticipantPlatformFee",
    inputs: [],
    outputs: [
      { name: "fundedFee", type: "uint96", internalType: "uint96" },
      {
        name: "tokenExchangeFee",
        type: "uint96",
        internalType: "uint96",
      },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getParticipants",
    inputs: [{ name: "id", type: "string", internalType: "string" }],
    outputs: [{ name: "", type: "address[]", internalType: "address[]" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getPerParticipantFeeForUnfundedHyperlogues",
    inputs: [],
    outputs: [{ name: "", type: "uint96", internalType: "uint96" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getResultPostRelayer",
    inputs: [],
    outputs: [{ name: "", type: "address", internalType: "address" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getRoleAdmin",
    inputs: [{ name: "role", type: "bytes32", internalType: "bytes32" }],
    outputs: [{ name: "", type: "bytes32", internalType: "bytes32" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getSigner",
    inputs: [],
    outputs: [{ name: "", type: "address", internalType: "address" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getTreasury",
    inputs: [],
    outputs: [{ name: "", type: "address", internalType: "address" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "grantRole",
    inputs: [
      { name: "role", type: "bytes32", internalType: "bytes32" },
      { name: "account", type: "address", internalType: "address" },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "hasRole",
    inputs: [
      { name: "role", type: "bytes32", internalType: "bytes32" },
      { name: "account", type: "address", internalType: "address" },
    ],
    outputs: [{ name: "", type: "bool", internalType: "bool" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "increaseCreatorContribution",
    inputs: [
      { name: "id", type: "string", internalType: "string" },
      {
        name: "additionalPayoutAmount",
        type: "uint256",
        internalType: "uint256",
      },
      {
        name: "tokenAmountToSend",
        type: "uint256",
        internalType: "uint256",
      },
    ],
    outputs: [],
    stateMutability: "payable",
  },
  {
    type: "function",
    name: "increaseMaxParticipants",
    inputs: [
      { name: "id", type: "string", internalType: "string" },
      {
        name: "newMaxParticipants",
        type: "uint32",
        internalType: "uint32",
      },
    ],
    outputs: [],
    stateMutability: "payable",
  },
  {
    type: "function",
    name: "initialize",
    inputs: [
      {
        name: "config",
        type: "tuple",
        internalType: "struct InitializeConfig",
        components: [
          { name: "owner", type: "address", internalType: "address" },
          { name: "signer", type: "address", internalType: "address" },
          {
            name: "upgrader",
            type: "address",
            internalType: "address",
          },
          {
            name: "contributionFeePercentage",
            type: "uint32",
            internalType: "uint32",
          },
          {
            name: "minOffsetStartForSubmission",
            type: "uint32",
            internalType: "uint32",
          },
          {
            name: "initiatorPlatformFee",
            type: "uint96",
            internalType: "uint96",
          },
          {
            name: "participantPlatformFee",
            type: "uint96",
            internalType: "uint96",
          },
          {
            name: "initiatorPeripheryPlatformFee",
            type: "uint96",
            internalType: "uint96",
          },
          {
            name: "perParticipantFeeForUnfundedHyperlogues",
            type: "uint96",
            internalType: "uint96",
          },
        ],
      },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "isHyperlogueRejected",
    inputs: [{ name: "id", type: "string", internalType: "string" }],
    outputs: [{ name: "", type: "bool", internalType: "bool" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "joinHyperlogue",
    inputs: [
      { name: "id", type: "string", internalType: "string" },
      {
        name: "tokensToSend",
        type: "uint256",
        internalType: "uint256",
      },
      { name: "signature", type: "bytes", internalType: "bytes" },
      {
        name: "signatureDeadline",
        type: "uint256",
        internalType: "uint256",
      },
    ],
    outputs: [],
    stateMutability: "payable",
  },
  {
    type: "function",
    name: "postPayoutRoot",
    inputs: [
      { name: "id", type: "string", internalType: "string" },
      { name: "payoutRoot", type: "bytes32", internalType: "bytes32" },
      { name: "signature", type: "bytes", internalType: "bytes" },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "proxiableUUID",
    inputs: [],
    outputs: [{ name: "", type: "bytes32", internalType: "bytes32" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "refundHyperlogue",
    inputs: [
      { name: "id", type: "string", internalType: "string" },
      { name: "startIndex", type: "uint256", internalType: "uint256" },
      { name: "batchSize", type: "uint256", internalType: "uint256" },
      {
        name: "attemptCreatorRefund",
        type: "bool",
        internalType: "bool",
      },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "rejectHyperlogue",
    inputs: [{ name: "id", type: "string", internalType: "string" }],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "renounceRole",
    inputs: [
      { name: "role", type: "bytes32", internalType: "bytes32" },
      {
        name: "callerConfirmation",
        type: "address",
        internalType: "address",
      },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "revokeRole",
    inputs: [
      { name: "role", type: "bytes32", internalType: "bytes32" },
      { name: "account", type: "address", internalType: "address" },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "setAgencyFeePercentageThresholdForFundedHyperlogues",
    inputs: [
      {
        name: "_agencyFeePercentageThreshold",
        type: "uint256",
        internalType: "uint256",
      },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "setContributionFeePercentage",
    inputs: [
      {
        name: "hyperlogueType",
        type: "uint8",
        internalType: "enum HyperlogueType",
      },
      {
        name: "_contributionFeePercentage",
        type: "uint32",
        internalType: "uint32",
      },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "setDefaultPostResultsGraceOffset",
    inputs: [
      {
        name: "hyperlogueType",
        type: "uint8",
        internalType: "enum HyperlogueType",
      },
      {
        name: "_defaultPostResultsGraceOffset",
        type: "uint48",
        internalType: "uint48",
      },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "setFreeParticipantsForUnfundedHyperlogues",
    inputs: [{ name: "_freeSlots", type: "uint32", internalType: "uint32" }],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "setInitiatorPeripheryPlatformFee",
    inputs: [
      {
        name: "hyperlogueType",
        type: "uint8",
        internalType: "enum HyperlogueType",
      },
      {
        name: "_initiatorPeripheryPlatformFee",
        type: "uint96",
        internalType: "uint96",
      },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "setInitiatorPlatformFee",
    inputs: [
      {
        name: "hyperlogueType",
        type: "uint8",
        internalType: "enum HyperlogueType",
      },
      {
        name: "_initiatorPlatformFee",
        type: "uint96",
        internalType: "uint96",
      },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "setMaxContributionFeePercentage",
    inputs: [
      {
        name: "hyperlogueType",
        type: "uint8",
        internalType: "enum HyperlogueType",
      },
      {
        name: "_maxContributionFeePercentage",
        type: "uint256",
        internalType: "uint256",
      },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "setMaxPostResultsGraceOffset",
    inputs: [
      {
        name: "hyperlogueType",
        type: "uint8",
        internalType: "enum HyperlogueType",
      },
      {
        name: "_maxPostResultsGraceOffset",
        type: "uint48",
        internalType: "uint48",
      },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "setMaxRewardClaimOffsetForTokenExchangeHyperlogues",
    inputs: [
      {
        name: "_maxRewardClaimOffset",
        type: "uint48",
        internalType: "uint48",
      },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "setMinOffsetForSubmissionStart",
    inputs: [
      {
        name: "hyperlogueType",
        type: "uint8",
        internalType: "enum HyperlogueType",
      },
      {
        name: "_minOffsetForSubmissionStart",
        type: "uint32",
        internalType: "uint32",
      },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "setMinimumMaxParticipants",
    inputs: [
      {
        name: "hyperlogueType",
        type: "uint8",
        internalType: "enum HyperlogueType",
      },
      {
        name: "_minimumMaxParticipants",
        type: "uint32",
        internalType: "uint32",
      },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "setParticipantPlatformFee",
    inputs: [
      {
        name: "hyperlogueType",
        type: "uint8",
        internalType: "enum HyperlogueType",
      },
      {
        name: "_participantPlatformFee",
        type: "uint96",
        internalType: "uint96",
      },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "setPerParticipantFeeForUnfundedHyperlogues",
    inputs: [
      {
        name: "_paidParticipantFee",
        type: "uint96",
        internalType: "uint96",
      },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "setResultPostRelayer",
    inputs: [
      {
        name: "_resultPostRelayer",
        type: "address",
        internalType: "address",
      },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "setSigner",
    inputs: [{ name: "_signer", type: "address", internalType: "address" }],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "setTreasury",
    inputs: [{ name: "_treasury", type: "address", internalType: "address" }],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "supportsInterface",
    inputs: [{ name: "interfaceId", type: "bytes4", internalType: "bytes4" }],
    outputs: [{ name: "", type: "bool", internalType: "bool" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "upgradeToAndCall",
    inputs: [
      {
        name: "newImplementation",
        type: "address",
        internalType: "address",
      },
      { name: "data", type: "bytes", internalType: "bytes" },
    ],
    outputs: [],
    stateMutability: "payable",
  },
  {
    type: "event",
    name: "AgencyFeePercentageThresholdChanged",
    inputs: [
      {
        name: "newAgencyFeePercentageThreshold",
        type: "uint256",
        indexed: false,
        internalType: "uint256",
      },
    ],
    anonymous: false,
  },
  {
    type: "event",
    name: "ContributionFeePercentageChanged",
    inputs: [
      {
        name: "hyperlogueType",
        type: "uint8",
        indexed: false,
        internalType: "enum HyperlogueType",
      },
      {
        name: "newContributionFeePercentage",
        type: "uint32",
        indexed: false,
        internalType: "uint32",
      },
    ],
    anonymous: false,
  },
  {
    type: "event",
    name: "DefaultPostResultsGraceOffsetChanged",
    inputs: [
      {
        name: "hyperlogueType",
        type: "uint8",
        indexed: false,
        internalType: "enum HyperlogueType",
      },
      {
        name: "newDefaultPostResultsGraceOffset",
        type: "uint48",
        indexed: false,
        internalType: "uint48",
      },
    ],
    anonymous: false,
  },
  {
    type: "event",
    name: "EIP712DomainChanged",
    inputs: [],
    anonymous: false,
  },
  {
    type: "event",
    name: "FreeParticipantsForUnfundedHyperloguesChanged",
    inputs: [
      {
        name: "newNumberOfParticipants",
        type: "uint32",
        indexed: false,
        internalType: "uint32",
      },
    ],
    anonymous: false,
  },
  {
    type: "event",
    name: "Initialized",
    inputs: [
      {
        name: "version",
        type: "uint64",
        indexed: false,
        internalType: "uint64",
      },
    ],
    anonymous: false,
  },
  {
    type: "event",
    name: "InitiatorPeripheryPlatformFeeChanged",
    inputs: [
      {
        name: "hyperlogueType",
        type: "uint8",
        indexed: false,
        internalType: "enum HyperlogueType",
      },
      {
        name: "newInitiatorPeripheryPlatformFee",
        type: "uint96",
        indexed: false,
        internalType: "uint96",
      },
    ],
    anonymous: false,
  },
  {
    type: "event",
    name: "InitiatorPlatformFeeChanged",
    inputs: [
      {
        name: "hyperlogueType",
        type: "uint8",
        indexed: false,
        internalType: "enum HyperlogueType",
      },
      {
        name: "newInitiatorPlatformFee",
        type: "uint96",
        indexed: false,
        internalType: "uint96",
      },
    ],
    anonymous: false,
  },
  {
    type: "event",
    name: "MaxContributionFeePercentageChanged",
    inputs: [
      {
        name: "hyperlogueType",
        type: "uint8",
        indexed: false,
        internalType: "enum HyperlogueType",
      },
      {
        name: "newMaxContributionFeePercentage",
        type: "uint256",
        indexed: false,
        internalType: "uint256",
      },
    ],
    anonymous: false,
  },
  {
    type: "event",
    name: "MaxPostResultsGraceOffsetChanged",
    inputs: [
      {
        name: "hyperlogueType",
        type: "uint8",
        indexed: false,
        internalType: "enum HyperlogueType",
      },
      {
        name: "newMaxPostResultsGraceOffset",
        type: "uint48",
        indexed: false,
        internalType: "uint48",
      },
    ],
    anonymous: false,
  },
  {
    type: "event",
    name: "MaxRewardClaimOffsetChanged",
    inputs: [
      {
        name: "newMaxRewardClaimOffset",
        type: "uint48",
        indexed: false,
        internalType: "uint48",
      },
    ],
    anonymous: false,
  },
  {
    "type": "event",
    "name": "ClaimedFromHyperlogue",
    "inputs": [
      {
        "name": "id",
        "type": "string",
        "indexed": true,
        "internalType": "string"
      },
      {
        "name": "claimer",
        "type": "address",
        "indexed": false,
        "internalType": "address"
      },
      {
        "name": "amount",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "CreatorContributionIncreased",
    "inputs": [
      {
        "name": "id",
        "type": "string",
        "indexed": true,
        "internalType": "string"
      },
      {
        "name": "creator",
        "type": "address",
        "indexed": false,
        "internalType": "address"
      },
      {
        "name": "additionalAmount",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "newTotalContribution",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "newPayoutAmount",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "HyperlogueCreated",
    "inputs": [
      {
        "name": "id",
        "type": "string",
        "indexed": true,
        "internalType": "string"
      },
      {
        "name": "hyperlogue",
        "type": "tuple",
        "indexed": false,
        "internalType": "struct Hyperlogue",
        "components": [
          {
            "name": "hyperlogueType",
            "type": "uint8",
            "internalType": "enum HyperlogueType"
          },
          { "name": "creator", "type": "address", "internalType": "address" },
          {
            "name": "payoutToken",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "payoutAmount",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "agencyFee",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "contributionFee",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "submissionStartTime",
            "type": "uint48",
            "internalType": "uint48"
          },
          {
            "name": "submissionEndTime",
            "type": "uint48",
            "internalType": "uint48"
          },
          {
            "name": "maxReleaseTimeByAgent",
            "type": "uint48",
            "internalType": "uint48"
          },
          {
            "name": "participantFee",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "minimumParticipants",
            "type": "uint32",
            "internalType": "uint32"
          },
          {
            "name": "agencyFeePercentage",
            "type": "uint32",
            "internalType": "uint32"
          },
          {
            "name": "contributionFeePercentage",
            "type": "uint32",
            "internalType": "uint32"
          },
          {
            "name": "contributionFeesClaimed",
            "type": "bool",
            "internalType": "bool"
          },
          {
            "name": "agencyFeesClaimed",
            "type": "bool",
            "internalType": "bool"
          },
          {
            "name": "maxParticipants",
            "type": "uint32",
            "internalType": "uint32"
          },
          {
            "name": "participantToken",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "rewardClaimDate",
            "type": "uint48",
            "internalType": "uint48"
          }
        ]
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "HyperloguePayoutRootSet",
    "inputs": [
      {
        "name": "id",
        "type": "string",
        "indexed": true,
        "internalType": "string"
      },
      {
        "name": "payoutRoot",
        "type": "bytes32",
        "indexed": false,
        "internalType": "bytes32"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "HyperlogueRejected",
    "inputs": [
      {
        "name": "id",
        "type": "string",
        "indexed": true,
        "internalType": "string"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "JoinedHyperlogue",
    "inputs": [
      {
        "name": "id",
        "type": "string",
        "indexed": true,
        "internalType": "string"
      },
      {
        "name": "participant",
        "type": "address",
        "indexed": false,
        "internalType": "address"
      },
      {
        "name": "amount",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "MaxParticipantsIncreased",
    "inputs": [
      {
        "name": "id",
        "type": "string",
        "indexed": true,
        "internalType": "string"
      },
      {
        "name": "oldMaxParticipants",
        "type": "uint32",
        "indexed": false,
        "internalType": "uint32"
      },
      {
        "name": "newMaxParticipants",
        "type": "uint32",
        "indexed": false,
        "internalType": "uint32"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "RefundedHyperlogue",
    "inputs": [
      {
        "name": "id",
        "type": "string",
        "indexed": true,
        "internalType": "string"
      },
      {
        "name": "participant",
        "type": "address",
        "indexed": false,
        "internalType": "address"
      },
      {
        "name": "amount",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "error",
    "name": "AddressEmptyCode",
    "inputs": [
      { "name": "target", "type": "address", "internalType": "address" }
    ]
  },
  {
    type: "event",
    name: "MinOffsetStartChange",
    inputs: [
      {
        name: "hyperlogueType",
        type: "uint8",
        indexed: false,
        internalType: "enum HyperlogueType",
      },
      {
        name: "newMinOffset",
        type: "uint32",
        indexed: false,
        internalType: "uint32",
      },
    ],
    anonymous: false,
  },
  {
    type: "event",
    name: "MinimumMaxParticipantsChanged",
    inputs: [
      {
        name: "hyperlogueType",
        type: "uint8",
        indexed: false,
        internalType: "enum HyperlogueType",
      },
      {
        name: "newMinimum",
        type: "uint32",
        indexed: false,
        internalType: "uint32",
      },
    ],
    anonymous: false,
  },
  {
    type: "event",
    name: "ParticipantPlatformFeeChanged",
    inputs: [
      {
        name: "hyperlogueType",
        type: "uint8",
        indexed: false,
        internalType: "enum HyperlogueType",
      },
      {
        name: "newEntrantPlatformFee",
        type: "uint96",
        indexed: false,
        internalType: "uint96",
      },
    ],
    anonymous: false,
  },
  {
    type: "event",
    name: "PerParticipantFeeForUnfundedHyperloguesChanged",
    inputs: [
      {
        name: "newPerParticipantFee",
        type: "uint96",
        indexed: false,
        internalType: "uint96",
      },
    ],
    anonymous: false,
  },
  {
    type: "event",
    name: "ResultPostRelayerChanged",
    inputs: [
      {
        name: "newRelayer",
        type: "address",
        indexed: false,
        internalType: "address",
      },
    ],
    anonymous: false,
  },
  {
    type: "event",
    name: "RoleAdminChanged",
    inputs: [
      {
        name: "role",
        type: "bytes32",
        indexed: true,
        internalType: "bytes32",
      },
      {
        name: "previousAdminRole",
        type: "bytes32",
        indexed: true,
        internalType: "bytes32",
      },
      {
        name: "newAdminRole",
        type: "bytes32",
        indexed: true,
        internalType: "bytes32",
      },
    ],
    anonymous: false,
  },
  {
    type: "event",
    name: "RoleGranted",
    inputs: [
      {
        name: "role",
        type: "bytes32",
        indexed: true,
        internalType: "bytes32",
      },
      {
        name: "account",
        type: "address",
        indexed: true,
        internalType: "address",
      },
      {
        name: "sender",
        type: "address",
        indexed: true,
        internalType: "address",
      },
    ],
    anonymous: false,
  },
  {
    type: "event",
    name: "RoleRevoked",
    inputs: [
      {
        name: "role",
        type: "bytes32",
        indexed: true,
        internalType: "bytes32",
      },
      {
        name: "account",
        type: "address",
        indexed: true,
        internalType: "address",
      },
      {
        name: "sender",
        type: "address",
        indexed: true,
        internalType: "address",
      },
    ],
    anonymous: false,
  },
  {
    type: "event",
    name: "SignerChanged",
    inputs: [
      {
        name: "newSigner",
        type: "address",
        indexed: false,
        internalType: "address",
      },
    ],
    anonymous: false,
  },
  {
    type: "event",
    name: "TreasuryChanged",
    inputs: [
      {
        name: "newTreasury",
        type: "address",
        indexed: false,
        internalType: "address",
      },
    ],
    anonymous: false,
  },
  {
    type: "event",
    name: "Upgraded",
    inputs: [
      {
        name: "implementation",
        type: "address",
        indexed: true,
        internalType: "address",
      },
    ],
    anonymous: false,
  },
  { type: "error", name: "AccessControlBadConfirmation", inputs: [] },
  {
    type: "error",
    name: "AccessControlUnauthorizedAccount",
    inputs: [
      { name: "account", type: "address", internalType: "address" },
      { name: "neededRole", type: "bytes32", internalType: "bytes32" },
    ],
  },
  {
    type: "error",
    name: "AddressEmptyCode",
    inputs: [{ name: "target", type: "address", internalType: "address" }],
  },
  {
    type: "error",
    name: "ERC1967InvalidImplementation",
    inputs: [
      {
        name: "implementation",
        type: "address",
        internalType: "address",
      },
    ],
  },
  { type: "error", name: "ERC1967NonPayable", inputs: [] },
  { type: "error", name: "FailedInnerCall", inputs: [] },
  { type: "error", name: "InvalidInitialization", inputs: [] },
  { type: "error", name: "NotInitializing", inputs: [] },
  { type: "error", name: "ReentrancyGuardReentrantCall", inputs: [] },
  { type: "error", name: "UUPSUnauthorizedCallContext", inputs: [] },
  {
    type: "error",
    name: "UUPSUnsupportedProxiableUUID",
    inputs: [{ name: "slot", type: "bytes32", internalType: "bytes32" }],
  },
] as const;

export const MOCK_TOKEN = [
  {
    inputs: [
      {
        internalType: "address",
        name: "spender",
        type: "address",
      },
      {
        internalType: "uint256",
        name: "value",
        type: "uint256",
      },
    ],
    name: "approve",
    outputs: [
      {
        internalType: "bool",
        name: "",
        type: "bool",
      },
    ],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      {
        internalType: "string",
        name: "name",
        type: "string",
      },
      {
        internalType: "string",
        name: "symbol",
        type: "string",
      },
    ],
    stateMutability: "nonpayable",
    type: "constructor",
  },
  {
    inputs: [
      {
        internalType: "address",
        name: "spender",
        type: "address",
      },
      {
        internalType: "uint256",
        name: "allowance",
        type: "uint256",
      },
      {
        internalType: "uint256",
        name: "needed",
        type: "uint256",
      },
    ],
    name: "ERC20InsufficientAllowance",
    type: "error",
  },
  {
    inputs: [
      {
        internalType: "address",
        name: "sender",
        type: "address",
      },
      {
        internalType: "uint256",
        name: "balance",
        type: "uint256",
      },
      {
        internalType: "uint256",
        name: "needed",
        type: "uint256",
      },
    ],
    name: "ERC20InsufficientBalance",
    type: "error",
  },
  {
    inputs: [
      {
        internalType: "address",
        name: "approver",
        type: "address",
      },
    ],
    name: "ERC20InvalidApprover",
    type: "error",
  },
  {
    inputs: [
      {
        internalType: "address",
        name: "receiver",
        type: "address",
      },
    ],
    name: "ERC20InvalidReceiver",
    type: "error",
  },
  {
    inputs: [
      {
        internalType: "address",
        name: "sender",
        type: "address",
      },
    ],
    name: "ERC20InvalidSender",
    type: "error",
  },
  {
    inputs: [
      {
        internalType: "address",
        name: "spender",
        type: "address",
      },
    ],
    name: "ERC20InvalidSpender",
    type: "error",
  },
  {
    anonymous: false,
    inputs: [
      {
        indexed: true,
        internalType: "address",
        name: "owner",
        type: "address",
      },
      {
        indexed: true,
        internalType: "address",
        name: "spender",
        type: "address",
      },
      {
        indexed: false,
        internalType: "uint256",
        name: "value",
        type: "uint256",
      },
    ],
    name: "Approval",
    type: "event",
  },
  {
    inputs: [
      {
        internalType: "address",
        name: "to",
        type: "address",
      },
      {
        internalType: "uint256",
        name: "value",
        type: "uint256",
      },
    ],
    name: "transfer",
    outputs: [
      {
        internalType: "bool",
        name: "",
        type: "bool",
      },
    ],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    anonymous: false,
    inputs: [
      {
        indexed: true,
        internalType: "address",
        name: "from",
        type: "address",
      },
      {
        indexed: true,
        internalType: "address",
        name: "to",
        type: "address",
      },
      {
        indexed: false,
        internalType: "uint256",
        name: "value",
        type: "uint256",
      },
    ],
    name: "Transfer",
    type: "event",
  },
  {
    inputs: [
      {
        internalType: "address",
        name: "from",
        type: "address",
      },
      {
        internalType: "address",
        name: "to",
        type: "address",
      },
      {
        internalType: "uint256",
        name: "value",
        type: "uint256",
      },
    ],
    name: "transferFrom",
    outputs: [
      {
        internalType: "bool",
        name: "",
        type: "bool",
      },
    ],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      {
        internalType: "address",
        name: "owner",
        type: "address",
      },
      {
        internalType: "address",
        name: "spender",
        type: "address",
      },
    ],
    name: "allowance",
    outputs: [
      {
        internalType: "uint256",
        name: "",
        type: "uint256",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [
      {
        internalType: "address",
        name: "account",
        type: "address",
      },
    ],
    name: "balanceOf",
    outputs: [
      {
        internalType: "uint256",
        name: "",
        type: "uint256",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "decimals",
    outputs: [
      {
        internalType: "uint8",
        name: "",
        type: "uint8",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "name",
    outputs: [
      {
        internalType: "string",
        name: "",
        type: "string",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "symbol",
    outputs: [
      {
        internalType: "string",
        name: "",
        type: "string",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "totalSupply",
    outputs: [
      {
        internalType: "uint256",
        name: "",
        type: "uint256",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
] as const;

export const ENTRY_POINT_ADDRESS = "0x0000000071727De22E5E9d8BAf0edAc6f37da032";

export const ENTRY_POINT_ABI = [
  {
    inputs: [
      { internalType: "bool", name: "success", type: "bool" },
      { internalType: "bytes", name: "ret", type: "bytes" },
    ],
    name: "DelegateAndRevert",
    type: "error",
  },
  {
    inputs: [
      { internalType: "uint256", name: "opIndex", type: "uint256" },
      { internalType: "string", name: "reason", type: "string" },
    ],
    name: "FailedOp",
    type: "error",
  },
  {
    inputs: [
      { internalType: "uint256", name: "opIndex", type: "uint256" },
      { internalType: "string", name: "reason", type: "string" },
      { internalType: "bytes", name: "inner", type: "bytes" },
    ],
    name: "FailedOpWithRevert",
    type: "error",
  },
  {
    inputs: [{ internalType: "bytes", name: "returnData", type: "bytes" }],
    name: "PostOpReverted",
    type: "error",
  },
  { inputs: [], name: "ReentrancyGuardReentrantCall", type: "error" },
  {
    inputs: [{ internalType: "address", name: "sender", type: "address" }],
    name: "SenderAddressResult",
    type: "error",
  },
  {
    inputs: [{ internalType: "address", name: "aggregator", type: "address" }],
    name: "SignatureValidationFailed",
    type: "error",
  },
  {
    anonymous: false,
    inputs: [
      {
        indexed: true,
        internalType: "bytes32",
        name: "userOpHash",
        type: "bytes32",
      },
      {
        indexed: true,
        internalType: "address",
        name: "sender",
        type: "address",
      },
      {
        indexed: false,
        internalType: "address",
        name: "factory",
        type: "address",
      },
      {
        indexed: false,
        internalType: "address",
        name: "paymaster",
        type: "address",
      },
    ],
    name: "AccountDeployed",
    type: "event",
  },
  { anonymous: false, inputs: [], name: "BeforeExecution", type: "event" },
  {
    anonymous: false,
    inputs: [
      {
        indexed: true,
        internalType: "address",
        name: "account",
        type: "address",
      },
      {
        indexed: false,
        internalType: "uint256",
        name: "totalDeposit",
        type: "uint256",
      },
    ],
    name: "Deposited",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      {
        indexed: true,
        internalType: "bytes32",
        name: "userOpHash",
        type: "bytes32",
      },
      {
        indexed: true,
        internalType: "address",
        name: "sender",
        type: "address",
      },
      {
        indexed: false,
        internalType: "uint256",
        name: "nonce",
        type: "uint256",
      },
      {
        indexed: false,
        internalType: "bytes",
        name: "revertReason",
        type: "bytes",
      },
    ],
    name: "PostOpRevertReason",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      {
        indexed: true,
        internalType: "address",
        name: "aggregator",
        type: "address",
      },
    ],
    name: "SignatureAggregatorChanged",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      {
        indexed: true,
        internalType: "address",
        name: "account",
        type: "address",
      },
      {
        indexed: false,
        internalType: "uint256",
        name: "totalStaked",
        type: "uint256",
      },
      {
        indexed: false,
        internalType: "uint256",
        name: "unstakeDelaySec",
        type: "uint256",
      },
    ],
    name: "StakeLocked",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      {
        indexed: true,
        internalType: "address",
        name: "account",
        type: "address",
      },
      {
        indexed: false,
        internalType: "uint256",
        name: "withdrawTime",
        type: "uint256",
      },
    ],
    name: "StakeUnlocked",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      {
        indexed: true,
        internalType: "address",
        name: "account",
        type: "address",
      },
      {
        indexed: false,
        internalType: "address",
        name: "withdrawAddress",
        type: "address",
      },
      {
        indexed: false,
        internalType: "uint256",
        name: "amount",
        type: "uint256",
      },
    ],
    name: "StakeWithdrawn",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      {
        indexed: true,
        internalType: "bytes32",
        name: "userOpHash",
        type: "bytes32",
      },
      {
        indexed: true,
        internalType: "address",
        name: "sender",
        type: "address",
      },
      {
        indexed: true,
        internalType: "address",
        name: "paymaster",
        type: "address",
      },
      {
        indexed: false,
        internalType: "uint256",
        name: "nonce",
        type: "uint256",
      },
      { indexed: false, internalType: "bool", name: "success", type: "bool" },
      {
        indexed: false,
        internalType: "uint256",
        name: "actualGasCost",
        type: "uint256",
      },
      {
        indexed: false,
        internalType: "uint256",
        name: "actualGasUsed",
        type: "uint256",
      },
    ],
    name: "UserOperationEvent",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      {
        indexed: true,
        internalType: "bytes32",
        name: "userOpHash",
        type: "bytes32",
      },
      {
        indexed: true,
        internalType: "address",
        name: "sender",
        type: "address",
      },
      {
        indexed: false,
        internalType: "uint256",
        name: "nonce",
        type: "uint256",
      },
    ],
    name: "UserOperationPrefundTooLow",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      {
        indexed: true,
        internalType: "bytes32",
        name: "userOpHash",
        type: "bytes32",
      },
      {
        indexed: true,
        internalType: "address",
        name: "sender",
        type: "address",
      },
      {
        indexed: false,
        internalType: "uint256",
        name: "nonce",
        type: "uint256",
      },
      {
        indexed: false,
        internalType: "bytes",
        name: "revertReason",
        type: "bytes",
      },
    ],
    name: "UserOperationRevertReason",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      {
        indexed: true,
        internalType: "address",
        name: "account",
        type: "address",
      },
      {
        indexed: false,
        internalType: "address",
        name: "withdrawAddress",
        type: "address",
      },
      {
        indexed: false,
        internalType: "uint256",
        name: "amount",
        type: "uint256",
      },
    ],
    name: "Withdrawn",
    type: "event",
  },
  {
    inputs: [
      { internalType: "uint32", name: "unstakeDelaySec", type: "uint32" },
    ],
    name: "addStake",
    outputs: [],
    stateMutability: "payable",
    type: "function",
  },
  {
    inputs: [{ internalType: "address", name: "account", type: "address" }],
    name: "balanceOf",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [
      { internalType: "address", name: "target", type: "address" },
      { internalType: "bytes", name: "data", type: "bytes" },
    ],
    name: "delegateAndRevert",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [{ internalType: "address", name: "account", type: "address" }],
    name: "depositTo",
    outputs: [],
    stateMutability: "payable",
    type: "function",
  },
  {
    inputs: [{ internalType: "address", name: "", type: "address" }],
    name: "deposits",
    outputs: [
      { internalType: "uint256", name: "deposit", type: "uint256" },
      { internalType: "bool", name: "staked", type: "bool" },
      { internalType: "uint112", name: "stake", type: "uint112" },
      { internalType: "uint32", name: "unstakeDelaySec", type: "uint32" },
      { internalType: "uint48", name: "withdrawTime", type: "uint48" },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ internalType: "address", name: "account", type: "address" }],
    name: "getDepositInfo",
    outputs: [
      {
        components: [
          { internalType: "uint256", name: "deposit", type: "uint256" },
          { internalType: "bool", name: "staked", type: "bool" },
          { internalType: "uint112", name: "stake", type: "uint112" },
          { internalType: "uint32", name: "unstakeDelaySec", type: "uint32" },
          { internalType: "uint48", name: "withdrawTime", type: "uint48" },
        ],
        internalType: "struct IStakeManager.DepositInfo",
        name: "info",
        type: "tuple",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [
      { internalType: "address", name: "sender", type: "address" },
      { internalType: "uint192", name: "key", type: "uint192" },
    ],
    name: "getNonce",
    outputs: [{ internalType: "uint256", name: "nonce", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ internalType: "bytes", name: "initCode", type: "bytes" }],
    name: "getSenderAddress",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      {
        components: [
          { internalType: "address", name: "sender", type: "address" },
          { internalType: "uint256", name: "nonce", type: "uint256" },
          { internalType: "bytes", name: "initCode", type: "bytes" },
          { internalType: "bytes", name: "callData", type: "bytes" },
          {
            internalType: "bytes32",
            name: "accountGasLimits",
            type: "bytes32",
          },
          {
            internalType: "uint256",
            name: "preVerificationGas",
            type: "uint256",
          },
          { internalType: "bytes32", name: "gasFees", type: "bytes32" },
          { internalType: "bytes", name: "paymasterAndData", type: "bytes" },
          { internalType: "bytes", name: "signature", type: "bytes" },
        ],
        internalType: "struct PackedUserOperation",
        name: "userOp",
        type: "tuple",
      },
    ],
    name: "getUserOpHash",
    outputs: [{ internalType: "bytes32", name: "", type: "bytes32" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [
      {
        components: [
          {
            components: [
              { internalType: "address", name: "sender", type: "address" },
              { internalType: "uint256", name: "nonce", type: "uint256" },
              { internalType: "bytes", name: "initCode", type: "bytes" },
              { internalType: "bytes", name: "callData", type: "bytes" },
              {
                internalType: "bytes32",
                name: "accountGasLimits",
                type: "bytes32",
              },
              {
                internalType: "uint256",
                name: "preVerificationGas",
                type: "uint256",
              },
              { internalType: "bytes32", name: "gasFees", type: "bytes32" },
              {
                internalType: "bytes",
                name: "paymasterAndData",
                type: "bytes",
              },
              { internalType: "bytes", name: "signature", type: "bytes" },
            ],
            internalType: "struct PackedUserOperation[]",
            name: "userOps",
            type: "tuple[]",
          },
          {
            internalType: "contract IAggregator",
            name: "aggregator",
            type: "address",
          },
          { internalType: "bytes", name: "signature", type: "bytes" },
        ],
        internalType: "struct IEntryPoint.UserOpsPerAggregator[]",
        name: "opsPerAggregator",
        type: "tuple[]",
      },
      { internalType: "address payable", name: "beneficiary", type: "address" },
    ],
    name: "handleAggregatedOps",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      {
        components: [
          { internalType: "address", name: "sender", type: "address" },
          { internalType: "uint256", name: "nonce", type: "uint256" },
          { internalType: "bytes", name: "initCode", type: "bytes" },
          { internalType: "bytes", name: "callData", type: "bytes" },
          {
            internalType: "bytes32",
            name: "accountGasLimits",
            type: "bytes32",
          },
          {
            internalType: "uint256",
            name: "preVerificationGas",
            type: "uint256",
          },
          { internalType: "bytes32", name: "gasFees", type: "bytes32" },
          { internalType: "bytes", name: "paymasterAndData", type: "bytes" },
          { internalType: "bytes", name: "signature", type: "bytes" },
        ],
        internalType: "struct PackedUserOperation[]",
        name: "ops",
        type: "tuple[]",
      },
      { internalType: "address payable", name: "beneficiary", type: "address" },
    ],
    name: "handleOps",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [{ internalType: "uint192", name: "key", type: "uint192" }],
    name: "incrementNonce",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      { internalType: "bytes", name: "callData", type: "bytes" },
      {
        components: [
          {
            components: [
              { internalType: "address", name: "sender", type: "address" },
              { internalType: "uint256", name: "nonce", type: "uint256" },
              {
                internalType: "uint256",
                name: "verificationGasLimit",
                type: "uint256",
              },
              {
                internalType: "uint256",
                name: "callGasLimit",
                type: "uint256",
              },
              {
                internalType: "uint256",
                name: "paymasterVerificationGasLimit",
                type: "uint256",
              },
              {
                internalType: "uint256",
                name: "paymasterPostOpGasLimit",
                type: "uint256",
              },
              {
                internalType: "uint256",
                name: "preVerificationGas",
                type: "uint256",
              },
              { internalType: "address", name: "paymaster", type: "address" },
              {
                internalType: "uint256",
                name: "maxFeePerGas",
                type: "uint256",
              },
              {
                internalType: "uint256",
                name: "maxPriorityFeePerGas",
                type: "uint256",
              },
            ],
            internalType: "struct EntryPoint.MemoryUserOp",
            name: "mUserOp",
            type: "tuple",
          },
          { internalType: "bytes32", name: "userOpHash", type: "bytes32" },
          { internalType: "uint256", name: "prefund", type: "uint256" },
          { internalType: "uint256", name: "contextOffset", type: "uint256" },
          { internalType: "uint256", name: "preOpGas", type: "uint256" },
        ],
        internalType: "struct EntryPoint.UserOpInfo",
        name: "opInfo",
        type: "tuple",
      },
      { internalType: "bytes", name: "context", type: "bytes" },
    ],
    name: "innerHandleOp",
    outputs: [
      { internalType: "uint256", name: "actualGasCost", type: "uint256" },
    ],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      { internalType: "address", name: "", type: "address" },
      { internalType: "uint192", name: "", type: "uint192" },
    ],
    name: "nonceSequenceNumber",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ internalType: "bytes4", name: "interfaceId", type: "bytes4" }],
    name: "supportsInterface",
    outputs: [{ internalType: "bool", name: "", type: "bool" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "unlockStake",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      {
        internalType: "address payable",
        name: "withdrawAddress",
        type: "address",
      },
    ],
    name: "withdrawStake",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      {
        internalType: "address payable",
        name: "withdrawAddress",
        type: "address",
      },
      { internalType: "uint256", name: "withdrawAmount", type: "uint256" },
    ],
    name: "withdrawTo",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  { stateMutability: "payable", type: "receive" },
] as const;
