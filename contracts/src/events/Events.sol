// SPDX-License-Identifier: AGPL-3.0-only
pragma solidity 0.8.26;

import {Hyperlogue, HyperlogueType} from "../structs/Structs.sol";

event HyperlogueCreated(string indexed id, Hyperlogue hyperlogue);

event HyperloguePayoutRootSet(string indexed id, bytes32 payoutRoot);

event ClaimedFromHyperlogue(string indexed id, address claimer, uint256 amount);

event SignerChanged(address newSigner);

event MinOffsetStartChange(HyperlogueType hyperlogueType, uint32 newMinOffset);

event ContributionFeePercentageChanged(HyperlogueType hyperlogueType, uint32 newContributionFeePercentage);

event ResultPostRelayerChanged(address newRelayer);

event RefundedHyperlogue(string indexed id, address participant, uint256 amount);

event HyperlogueRejected(string indexed id);

event JoinedHyperlogue(string indexed id, address participant, uint256 amount);

event InitiatorPlatformFeeChanged(HyperlogueType hyperlogueType, uint96 newInitiatorPlatformFee);

event ParticipantPlatformFeeChanged(HyperlogueType hyperlogueType, uint96 newEntrantPlatformFee);

event MaxContributionFeePercentageChanged(HyperlogueType hyperlogueType, uint256 newMaxContributionFeePercentage);

event AgencyFeePercentageThresholdChanged(uint256 newAgencyFeePercentageThreshold);

event DefaultPostResultsGraceOffsetChanged(HyperlogueType hyperlogueType, uint48 newDefaultPostResultsGraceOffset);

event MaxPostResultsGraceOffsetChanged(HyperlogueType hyperlogueType, uint48 newMaxPostResultsGraceOffset);

event MaxRewardClaimOffsetChanged(uint48 newMaxRewardClaimOffset);

event FreeParticipantsForUnfundedHyperloguesChanged(uint32 newNumberOfParticipants);

event PerParticipantFeeForUnfundedHyperloguesChanged(uint96 newPerParticipantFee);

event MaxParticipantsIncreased(string indexed id, uint32 oldMaxParticipants, uint32 newMaxParticipants);

event MinimumMaxParticipantsChanged(HyperlogueType hyperlogueType, uint32 newMinimum);

event TreasuryChanged(address newTreasury);

event CreatorContributionIncreased(
    string indexed id, address creator, uint256 additionalAmount, uint256 newTotalContribution, uint256 newPayoutAmount
);

event InitiatorPeripheryPlatformFeeChanged(HyperlogueType hyperlogueType, uint96 newInitiatorPeripheryPlatformFee);
