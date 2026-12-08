// SPDX-License-Identifier: AGPL-3.0-only
pragma solidity 0.8.26;

import "@openzeppelin/contracts/utils/structs/EnumerableSet.sol";
import {BitMaps} from "@openzeppelin/contracts/utils/structs/BitMaps.sol";

uint256 constant PERCENTAGE_BASE = 10_000;

struct Hyperlogue {
    HyperlogueType hyperlogueType;
    address creator;
    address payoutToken;
    /// @dev In case of funded hyperlogues, this is the total amount of tokens to be claimed as rewards by the participants
    /// @dev In case of token exchange hyperlogues, this is the total creator contribution to be distributed to the participants in the payout token
    uint256 payoutAmount;
    /// @dev In case of funded hyperlogues, this is the total amount of agency fee to be claimed by the creator
    /// @dev In case of token exchange hyperlogues, this is the total amount raised by the participants in the participant token to be claimed by the creator
    uint256 agencyFee;
    uint256 contributionFee;
    uint48 submissionStartTime;
    uint48 submissionEndTime;
    uint48 maxReleaseTimeByAgent;
    uint256 participantFee;
    uint32 minimumParticipants;
    uint32 agencyFeePercentage;
    uint32 contributionFeePercentage;
    bool contributionFeesClaimed;
    bool agencyFeesClaimed;
    uint32 maxParticipants;
    // Token Exchange specific fields
    address participantToken;
    uint48 rewardClaimDate;
}

struct Storage {
    mapping(string id => Hyperlogue) hyperlogues;
    mapping(string id => bytes32 hyperloguePayoutRoot) hyperloguePayoutRoots;
    mapping(string id => uint256) hyperlogueClaimedSum;
    mapping(string id => mapping(address => bool)) hyperlogueRefunded;
    mapping(string id => EnumerableSet.AddressSet) participants;
    mapping(string => mapping(address => uint256)) amountSent;
    mapping(string id => bool) rejected;
    mapping(address user => BitMaps.BitMap) claimedHyperlogues;
    address signer;
    address resultPostRelayer;
    address treasury;
    FundedHyperlogueConfig fundedHyperlogueConfig;
    UnfundedHyperlogueConfig unfundedHyperlogueConfig;
    TokenExchangeHyperlogueConfig tokenExchangeHyperlogueConfig;
}

enum HyperlogueType {
    Funded,
    Unfunded,
    TokenExchange
}

struct InitializeConfig {
    address owner;
    address signer;
    address upgrader;
    uint32 contributionFeePercentage;
    uint32 minOffsetStartForSubmission;
    uint96 initiatorPlatformFee;
    uint96 participantPlatformFee;
    uint96 initiatorPeripheryPlatformFee;
    uint96 perParticipantFeeForUnfundedHyperlogues;
}

struct FundedHyperlogueConfig {
    uint32 contributionFeePercentage;
    uint32 minOffsetForSubmissionStart;
    uint96 initiatorPlatformFee;
    // Platform fee for initiator periphery functions outside of create (increase contribution and max participants)
    uint96 initiatorPeripheryPlatformFee;
    uint96 participantPlatformFee;
    uint256 MAX_CONTRIBUTION_FEE_PERCENTAGE;
    uint256 AGENCY_FEE_PERCENTAGE_THRESHOLD;
    uint48 DEFAULT_POST_RESULTS_GRACE_OFFSET;
    uint48 MAX_POST_RESULTS_GRACE_OFFSET;
    uint32 minimumMaxParticipants;
}

struct UnfundedHyperlogueConfig {
    uint32 minOffsetForSubmissionStart;
    uint96 initiatorPlatformFee;
    uint96 initiatorPeripheryPlatformFee;
    uint48 DEFAULT_POST_RESULTS_GRACE_OFFSET;
    uint48 MAX_POST_RESULTS_GRACE_OFFSET;
    uint32 freeParticipantCount;
    uint96 perExtraParticipantFee;
    uint32 minimumMaxParticipants;
}

struct TokenExchangeHyperlogueConfig {
    uint32 contributionFeePercentage;
    uint32 minOffsetForSubmissionStart;
    uint96 initiatorPlatformFee;
    uint96 initiatorPeripheryPlatformFee;
    uint96 participantPlatformFee;
    uint256 MAX_CONTRIBUTION_FEE_PERCENTAGE;
    uint48 DEFAULT_POST_RESULTS_GRACE_OFFSET;
    uint48 MAX_POST_RESULTS_GRACE_OFFSET;
    uint48 MAX_REWARD_CLAIM_OFFSET;
    uint32 minimumMaxParticipants;
}
