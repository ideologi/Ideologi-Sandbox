// SPDX-License-Identifier: AGPL-3.0-only
pragma solidity 0.8.26;

import {SafeERC20WithTaxCheck} from "../libraries/SafeERC20WithTaxCheck.sol";
import "../structs/Structs.sol";
import "../errors/Errors.sol";
import "../events/Events.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {MerkleProof} from "@openzeppelin/contracts/utils/cryptography/MerkleProof.sol";
import {BitMaps} from "@openzeppelin/contracts/utils/structs/BitMaps.sol";

/// @dev library to process Funded Hyperlogues

library FundedHyperlogue {
    using EnumerableSet for EnumerableSet.AddressSet;
    using BitMaps for BitMaps.BitMap;

    //-----------------------------------------------------------------------------------
    // External functions
    //-----------------------------------------------------------------------------------

    /// @notice Creates a funded Hyperlogue
    /// @param id The id of the Hyperlogue
    /// @param hyperlogue The Hyperlogue struct
    /// @param store The contract storage to mutate
    /// @param tokenAmountToSend The amount of tokens to send to the contract

    function createHyperlogue(
        string calldata id,
        Hyperlogue memory hyperlogue,
        Storage storage store,
        uint256 tokenAmountToSend
    ) external {
        _checkInitiatorGas(store, false);

        if (hyperlogue.contributionFeePercentage != 0) {
            _revert(CreateHyperlogue_ContributionFeePercentageMustBeZeroSoItCanBeInitialized.selector);
        }

        /// @custom:auditor - This is important for the refund function
        if (hyperlogue.minimumParticipants == 0) {
            _revert(MinParticipantsCannotBeZero.selector);
        }

        if (hyperlogue.payoutToken == address(0)) {
            _revert(PayoutTokenCannotBeZero.selector);
        }

        if (hyperlogue.contributionFee != 0) {
            _revert(CreateHyperlogue_ContributionFeeMustBeZero.selector);
        }

        if (hyperlogue.agencyFee != 0) {
            _revert(CreateHyperlogue_AgencyFeeMustBeZero.selector);
        }

        if (hyperlogue.agencyFeesClaimed) {
            _revert(CreateHyperlogue_AgencyFeesClaimedMustBeFalse.selector);
        }

        if (hyperlogue.contributionFeesClaimed) {
            _revert(CreateHyperlogue_ContributionFeesClaimedMustBeFalse.selector);
        }

        if (hyperlogue.creator == address(0)) {
            _revert(HyperlogueCannotHaveZeroCreator.selector);
        }

        if (hyperlogue.submissionStartTime < block.timestamp + store.fundedHyperlogueConfig.minOffsetForSubmissionStart)
        {
            _revert(StartTimeCannotBeInPast.selector);
        }

        if (hyperlogue.submissionEndTime < hyperlogue.submissionStartTime) {
            _revert(EndTimeCannotBeBeforeStartTime.selector);
        }

        // 0. If not specified, the max release timestamp by the agent is the submission end time + 1 day (default)
        // 1. If specified, the max release timestamp by the agent cannot be before the submission end time
        // 2. If specified, also cannot be greater than the max post results grace offset (1 week)
        if (hyperlogue.maxReleaseTimeByAgent == 0) {
            hyperlogue.maxReleaseTimeByAgent =
                hyperlogue.submissionEndTime + store.fundedHyperlogueConfig.DEFAULT_POST_RESULTS_GRACE_OFFSET;
        } else if (hyperlogue.maxReleaseTimeByAgent < hyperlogue.submissionEndTime) {
            _revert(ReleaseTimeCannotBeforeEndTime.selector);
        }

        if (
            hyperlogue.maxReleaseTimeByAgent
                > hyperlogue.submissionEndTime + store.fundedHyperlogueConfig.MAX_POST_RESULTS_GRACE_OFFSET
        ) {
            _revert(ReleaseTimeCannotAfterMaxOffsetAfterSubmissionEndTime.selector);
        }

        if (store.hyperlogues[id].creator != address(0)) {
            _revert(HyperlogueAlreadyExists.selector);
        }

        if (hyperlogue.participantFee == 0 && hyperlogue.payoutAmount == 0) {
            _revert(IncorrectHyperlogueType.selector);
        }

        if (hyperlogue.agencyFeePercentage > store.fundedHyperlogueConfig.AGENCY_FEE_PERCENTAGE_THRESHOLD) {
            _revert(AgencyFeeExceedsThreshold.selector);
        }

        if (hyperlogue.participantFee == 0 && hyperlogue.agencyFeePercentage > 0) {
            _revert(AgencyFeeExistWhileNoParticipantFee.selector);
        }

        if (hyperlogue.maxParticipants == 0) {
            hyperlogue.maxParticipants = type(uint32).max; // Default behaviour
        } else if (hyperlogue.maxParticipants < store.fundedHyperlogueConfig.minimumMaxParticipants) {
            _revert(MaxParticipantsBelowMinimumThreshold.selector);
        }

        if (hyperlogue.minimumParticipants > hyperlogue.maxParticipants) {
            _revert(MinimumParticipantsExceedsMaxParticipants.selector);
        }

        //Transfer the tokens from the creator to the contract
        uint32 contributionFeePercentage = store.fundedHyperlogueConfig.contributionFeePercentage;
        if (hyperlogue.payoutAmount > 0) {
            uint256 minContributionFee = hyperlogue.payoutAmount * uint256(contributionFeePercentage) / PERCENTAGE_BASE;
            uint256 minToTransfer = hyperlogue.payoutAmount + minContributionFee;
            uint256 amountTransferred = SafeERC20WithTaxCheck.safeTransferFrom(
                hyperlogue.payoutToken, msg.sender, address(this), tokenAmountToSend, minToTransfer
            );

            uint256 contributionFee = amountTransferred * uint256(contributionFeePercentage)
                / (PERCENTAGE_BASE + uint256(contributionFeePercentage));
            store.amountSent[id][hyperlogue.creator] = amountTransferred;
            hyperlogue.contributionFee = contributionFee;
            hyperlogue.payoutAmount = amountTransferred - contributionFee;
        }

        hyperlogue.contributionFeePercentage = contributionFeePercentage;
        store.hyperlogues[id] = hyperlogue;
        emit HyperlogueCreated(id, hyperlogue);
    }

    /// @notice Increases max participants for a funded hyperlogue
    /// @param id The id of the Hyperlogue
    /// @param newMaxParticipants The new max participants
    /// @param store The contract storage to mutate
    function increaseMaxParticipants(string calldata id, uint32 newMaxParticipants, Storage storage store) external {
        _checkInitiatorGas(store, true);

        Hyperlogue storage hyperlogue = store.hyperlogues[id];

        if (hyperlogue.creator == address(0)) {
            _revert(HyperlogueNotExists.selector);
        }

        if (hyperlogue.creator != msg.sender) {
            _revert(SenderNotHyperlogueCreator.selector);
        }

        if (store.rejected[id]) {
            _revert(HLAlreadyRejected.selector);
        }

        if (block.timestamp >= hyperlogue.submissionEndTime) {
            _revert(CannotIncreaseMaxParticipantsAfterSubmissionEndTime.selector);
        }

        if (newMaxParticipants <= hyperlogue.maxParticipants) {
            _revert(NewMaxParticipantsMustBeGreaterThanCurrent.selector);
        }

        uint32 oldMax = hyperlogue.maxParticipants;
        hyperlogue.maxParticipants = newMaxParticipants;

        emit MaxParticipantsIncreased(id, oldMax, newMaxParticipants);
    }

    function increaseCreatorContribution(
        string calldata id,
        uint256 additionalPayoutAmount,
        uint256 tokenAmountToSend,
        Storage storage store
    ) external {
        _checkInitiatorGas(store, true);

        Hyperlogue storage hyperlogue = store.hyperlogues[id];

        if (hyperlogue.creator == address(0)) {
            _revert(HyperlogueNotExists.selector);
        }

        if (hyperlogue.creator != msg.sender) {
            _revert(SenderNotHyperlogueCreator.selector);
        }

        if (store.rejected[id]) {
            _revert(HLAlreadyRejected.selector);
        }

        if (block.timestamp >= hyperlogue.submissionEndTime) {
            _revert(CannotIncreaseCreatorContributionAfterSubmissionEndTime.selector);
        }

        if (additionalPayoutAmount == 0) {
            _revert(ZeroAdditionalPayout.selector);
        }

        uint32 contributionFeePercentage = hyperlogue.contributionFeePercentage;
        uint256 minContributionFee = additionalPayoutAmount * uint256(contributionFeePercentage) / PERCENTAGE_BASE;
        uint256 minToTransfer = additionalPayoutAmount + minContributionFee;

        uint256 amountTransferred = SafeERC20WithTaxCheck.safeTransferFrom(
            hyperlogue.payoutToken, msg.sender, address(this), tokenAmountToSend, minToTransfer
        );

        uint256 contributionFee = amountTransferred * uint256(contributionFeePercentage)
            / (PERCENTAGE_BASE + uint256(contributionFeePercentage));

        store.amountSent[id][msg.sender] += amountTransferred;
        hyperlogue.payoutAmount += (amountTransferred - contributionFee);
        hyperlogue.contributionFee += contributionFee;

        emit CreatorContributionIncreased(
            id, msg.sender, amountTransferred, store.amountSent[id][msg.sender], hyperlogue.payoutAmount
        );
    }

    /// @notice Join a funded Hyperlogue
    /// @param id The id of the Hyperlogue
    /// @param tokensToSend The amount of ERC20 tokens to send
    /// @param store The contract storage to mutate
    function joinHyperlogue(string calldata id, uint256 tokensToSend, Storage storage store) external {
        _checkParticipantGas(store);

        Hyperlogue memory hyperlogue = store.hyperlogues[id];

        if (store.rejected[id]) {
            _revert(CannotJoinRejectedHL.selector);
        }

        if (hyperlogue.creator == address(0)) {
            _revert(HyperlogueNotExists.selector);
        }

        if (hyperlogue.creator == msg.sender) {
            _revert(CreatorCannotJoinHyperlogue.selector);
        }

        if (store.participants[id].contains(msg.sender)) {
            _revert(AlreadyJoined.selector);
        }

        if (block.timestamp < hyperlogue.submissionStartTime) {
            _revert(CannotJoinBeforeSubmissionStartTime.selector);
        }

        if (hyperlogue.submissionEndTime <= block.timestamp) {
            _revert(CannotJoinAfterSubmissionEndTime.selector);
        }

        if (store.participants[id].length() >= hyperlogue.maxParticipants) {
            _revert(MaxParticipantsReachedForHyperlogue.selector);
        }

        store.participants[id].add(msg.sender);

        uint256 tokensTransferred;
        if (hyperlogue.participantFee > 0 || tokensToSend > 0) {
            uint256 minContributionFee =
                hyperlogue.participantFee * hyperlogue.contributionFeePercentage / PERCENTAGE_BASE;
            uint256 minToTransfer = hyperlogue.participantFee + minContributionFee;
            tokensTransferred = SafeERC20WithTaxCheck.safeTransferFrom(
                hyperlogue.payoutToken, msg.sender, address(this), tokensToSend, minToTransfer
            );

            uint256 contributionFee = tokensTransferred * uint256(hyperlogue.contributionFeePercentage)
                / (PERCENTAGE_BASE + uint256(hyperlogue.contributionFeePercentage));
            uint256 agencyFee = (tokensTransferred - contributionFee) * hyperlogue.agencyFeePercentage / PERCENTAGE_BASE;

            uint256 totalFees = agencyFee + contributionFee;

            store.hyperlogues[id].payoutAmount += tokensTransferred - totalFees;
            store.hyperlogues[id].agencyFee += agencyFee;
            store.hyperlogues[id].contributionFee += contributionFee;
            //Update the amount paid
            store.amountSent[id][msg.sender] += tokensTransferred;
        }
        emit JoinedHyperlogue(id, msg.sender, tokensTransferred);
    }

    function rejectHyperlogue(string calldata id, Storage storage store) external {
        Hyperlogue memory hyperlogue = store.hyperlogues[id];

        if (hyperlogue.creator == address(0)) {
            _revert(HyperlogueNotExists.selector);
        }

        if (hyperlogue.submissionStartTime <= block.timestamp) {
            _revert(CannotRejectAfterSubmissionStartTime.selector);
        }

        if (store.rejected[id]) {
            _revert(HLAlreadyRejected.selector);
        }

        store.rejected[id] = true;

        address creator = hyperlogue.creator;
        store.hyperlogueRefunded[id][creator] = true;
        uint256 initiatorShare = store.amountSent[id][creator];
        if (initiatorShare > 0) {
            SafeERC20.safeTransfer(IERC20(hyperlogue.payoutToken), creator, initiatorShare);
            emit RefundedHyperlogue(id, creator, initiatorShare);
        }
        emit HyperlogueRejected(id);
    }

    /// @notice Refunds participants when minimum participants not reached after submission end
    /// @param id The id of the Hyperlogue
    /// @param startIndex The starting index for batch processing participants
    /// @param batchSize The number of participants to process in this batch
    /// @param attemptCreatorRefund Whether to attempt refunding the creator
    /// @param store The contract storage to mutate
    function refundHyperlogue(
        string calldata id,
        uint256 startIndex,
        uint256 batchSize,
        bool attemptCreatorRefund,
        Storage storage store
    ) external {
        Hyperlogue memory hyperlogue = store.hyperlogues[id];

        if (hyperlogue.submissionEndTime > block.timestamp) {
            _revert(CannotRefundBeforeSubmissionEndTime.selector);
        }

        uint256 participantCount = store.participants[id].length();

        if (participantCount >= hyperlogue.minimumParticipants) {
            _revert(ReachedMinimumParticipants.selector);
        }

        address creator = store.hyperlogues[id].creator;

        // Refund the creator, if not already refunded
        if (attemptCreatorRefund && !store.hyperlogueRefunded[id][creator]) {
            store.hyperlogueRefunded[id][creator] = true;
            uint256 initiatorShare = store.amountSent[id][creator];
            if (initiatorShare > 0) {
                SafeERC20.safeTransfer(IERC20(hyperlogue.payoutToken), creator, initiatorShare);
                emit RefundedHyperlogue(id, creator, initiatorShare);
            }
        }

        uint256 endIndex = startIndex + batchSize;
        // Ensure we don't exceed the bounds of the array
        if (endIndex > participantCount) {
            endIndex = participantCount;
        }

        for (uint256 i = startIndex; i < endIndex; i++) {
            address recipient = store.participants[id].at(i);
            uint256 amountSent = store.amountSent[id][recipient];
            if (!store.hyperlogueRefunded[id][recipient] && amountSent > 0) {
                store.hyperlogueRefunded[id][recipient] = true;
                SafeERC20.safeTransfer(IERC20(hyperlogue.payoutToken), recipient, amountSent);
                emit RefundedHyperlogue(id, recipient, amountSent);
            }
        }
    }

    /// @notice Sets the payout root of a Hyperlogue
    /// @param id The id of the Hyperlogue
    /// @param payoutRoot The payout root of the Hyperlogue
    /// @param store The contract storage to mutate
    function postPayoutRoot(string calldata id, bytes32 payoutRoot, Storage storage store) external {
        Hyperlogue memory hyperlogue = store.hyperlogues[id];

        if (hyperlogue.submissionEndTime > block.timestamp) {
            _revert(NotYetSubmissionEndTime.selector);
        }

        if (store.rejected[id]) {
            _revert(HLAlreadyRejected.selector);
        }

        address creator = hyperlogue.creator;

        // If the max release timestmap is not yet reached, only the creator can post the root
        if (block.timestamp <= hyperlogue.maxReleaseTimeByAgent) {
            if (msg.sender != creator) {
                _revert(SenderNotHyperlogueCreator.selector);
            }
        }

        // If it is past the max agent release timestamp, the result post relayer or creator can post the root
        if (hyperlogue.maxReleaseTimeByAgent < block.timestamp) {
            if (msg.sender != store.resultPostRelayer && msg.sender != creator) {
                _revert(SenderNotIdealogi.selector);
            }
        }

        if (store.hyperloguePayoutRoots[id] != bytes32(0)) {
            _revert(RootAlreadySet.selector);
        }
        store.hyperloguePayoutRoots[id] = payoutRoot;
        emit HyperloguePayoutRootSet(id, payoutRoot);
    }

    /// @notice Claims the payout from a Hyperlogue
    /// @param id The id of the Hyperlogue
    /// @param amount The amount to claim
    /// @param proof The Merkle proof
    /// @param toAddress The address to send the payout to
    function claimFromHyperlogue(
        Storage storage store,
        string memory id,
        uint256 amount,
        bytes32[] calldata proof,
        address toAddress
    ) external {
        Hyperlogue memory hyperlogue = store.hyperlogues[id];

        if (!hyperlogue.contributionFeesClaimed) {
            store.hyperlogues[id].contributionFeesClaimed = true;
            if (hyperlogue.contributionFee > 0) {
                SafeERC20.safeTransfer(IERC20(hyperlogue.payoutToken), store.treasury, hyperlogue.contributionFee);
            }
        }
        if (!hyperlogue.agencyFeesClaimed) {
            store.hyperlogues[id].agencyFeesClaimed = true;
            if (hyperlogue.agencyFee > 0) {
                SafeERC20.safeTransfer(IERC20(hyperlogue.payoutToken), hyperlogue.creator, hyperlogue.agencyFee);
            }
        }

        bytes32 root = store.hyperloguePayoutRoots[id];
        if (root == bytes32(0)) {
            _revert(RootNotPosted.selector);
        }

        address payoutAddress = toAddress != address(0) ? toAddress : msg.sender;

        if (!store.participants[id].contains(payoutAddress)) {
            _revert(NotAParticipant.selector);
        }

        bytes32 leaf = keccak256(bytes.concat(keccak256(abi.encode(payoutAddress, amount))));
        if (!MerkleProof.verify(proof, root, leaf)) {
            _revert(InvalidClaimProof.selector);
        }

        uint256 participantCount = store.participants[id].length();
        if (participantCount < hyperlogue.minimumParticipants) {
            _revert(NotReachedMinimumParticipants.selector);
        }
        if (store.claimedHyperlogues[payoutAddress].get(uint256(keccak256(abi.encode(id))))) {
            _revert(AlreadyClaimedFromHyperlogue.selector);
        }

        uint256 newTotalAmountClaimed = store.hyperlogueClaimedSum[id] + amount;
        if (newTotalAmountClaimed > hyperlogue.payoutAmount) {
            _revert(CannotClaimMoreThanTotalDeposit.selector);
        }

        store.claimedHyperlogues[payoutAddress].set(uint256(keccak256(abi.encode(id))));
        store.hyperlogueClaimedSum[id] = newTotalAmountClaimed;

        if (amount > 0) {
            SafeERC20.safeTransfer(IERC20(hyperlogue.payoutToken), payoutAddress, amount);
        }

        emit ClaimedFromHyperlogue(id, msg.sender, amount);
    }

    /// @notice Claims contribution and agency fees from a Hyperlogue
    /// @param store The storage struct from HyperlogueCreator
    /// @param id The id of the Hyperlogue to claim fees from
    /// @dev Requires that the payout root has been posted
    /// @dev Requires that the minimum number of participants has been reached
    /// @dev Transfers transaction and agency fees to the owner if not already claimed
    function claimFeesFromHyperlogue(Storage storage store, string memory id) external {
        Hyperlogue memory hyperlogue = store.hyperlogues[id];

        bytes32 root = store.hyperloguePayoutRoots[id];
        if (root == bytes32(0)) {
            _revert(RootNotPosted.selector);
        }

        uint256 participantCount = store.participants[id].length();
        if (participantCount < hyperlogue.minimumParticipants) {
            _revert(NotReachedMinimumParticipants.selector);
        }

        if (hyperlogue.contributionFeesClaimed && hyperlogue.agencyFeesClaimed) {
            _revert(FeesAlreadyClaimed.selector);
        }

        if (!hyperlogue.contributionFeesClaimed) {
            store.hyperlogues[id].contributionFeesClaimed = true;
            if (hyperlogue.contributionFee > 0) {
                SafeERC20.safeTransfer(IERC20(hyperlogue.payoutToken), store.treasury, hyperlogue.contributionFee);
            }
        }

        if (!hyperlogue.agencyFeesClaimed) {
            store.hyperlogues[id].agencyFeesClaimed = true;
            if (hyperlogue.agencyFee > 0) {
                SafeERC20.safeTransfer(IERC20(hyperlogue.payoutToken), hyperlogue.creator, hyperlogue.agencyFee);
            }
        }
    }

    //-----------------------------------------------------------------------------------
    // Internal functions
    //-----------------------------------------------------------------------------------

    /**
     * @notice More efficiently reverts with a bytes4 selector
     * @param selector The selector to revert with
     */
    function _revert(bytes4 selector) internal pure {
        // solhint-disable-next-line no-inline-assembly
        assembly {
            mstore(0x0, selector)
            revert(0x0, 0x04)
        }
    }

    function _checkInitiatorGas(Storage storage store, bool trueIfPeriphery) internal view {
        if (trueIfPeriphery) {
            if (msg.value < store.fundedHyperlogueConfig.initiatorPeripheryPlatformFee) {
                _revert(InsufficientGasSubsidy.selector);
            }
        } else {
            if (msg.value < store.fundedHyperlogueConfig.initiatorPlatformFee) {
                _revert(InsufficientGasSubsidy.selector);
            }
        }
    }

    function _checkParticipantGas(Storage storage store) internal view {
        if (msg.value < store.fundedHyperlogueConfig.participantPlatformFee) {
            _revert(InsufficientGasSubsidy.selector);
        }
    }
}
