// SPDX-License-Identifier: AGPL-3.0-only
pragma solidity 0.8.26;

import "../structs/Structs.sol";
import "../errors/Errors.sol";
import "../events/Events.sol";

/// @dev library to process Unfunded Hyperlogues

library UnfundedHyperlogue {
    using EnumerableSet for EnumerableSet.AddressSet;

    //-----------------------------------------------------------------------------------
    // External functions
    //-----------------------------------------------------------------------------------

    /// @notice Creates an unfunded Hyperlogue
    /// @param id The id of the Hyperlogue
    /// @param hyperlogue The Hyperlogue struct
    /// @param store The contract storage to mutate
    function createHyperlogue(string calldata id, Hyperlogue memory hyperlogue, Storage storage store) external {
        _checkGas(false, 0, hyperlogue.maxParticipants, store);

        if (hyperlogue.creator == address(0)) {
            _revert(HyperlogueCannotHaveZeroCreator.selector);
        }

        if (
            hyperlogue.submissionStartTime
                < block.timestamp + store.unfundedHyperlogueConfig.minOffsetForSubmissionStart
        ) {
            _revert(StartTimeCannotBeInPast.selector);
        }

        if (hyperlogue.submissionEndTime < hyperlogue.submissionStartTime) {
            _revert(EndTimeCannotBeBeforeStartTime.selector);
        }

        if (store.hyperlogues[id].creator != address(0)) {
            _revert(HyperlogueAlreadyExists.selector);
        }

        /// @custom:auditor - This is important for the refund function
        if (hyperlogue.minimumParticipants == 0) {
            _revert(MinParticipantsCannotBeZero.selector);
        }

        // 0. If not specified, the max release timestamp by the agent is the submission end time + 1 day (default)
        // 1. If specified, the max release timestamp by the agent cannot be before the submission end time
        // 2. If specified, also cannot be greater than the max post results grace offset (1 week)
        if (hyperlogue.maxReleaseTimeByAgent == 0) {
            hyperlogue.maxReleaseTimeByAgent =
                hyperlogue.submissionEndTime + store.unfundedHyperlogueConfig.DEFAULT_POST_RESULTS_GRACE_OFFSET;
        } else if (hyperlogue.maxReleaseTimeByAgent < hyperlogue.submissionEndTime) {
            _revert(ReleaseTimeCannotBeforeEndTime.selector);
        }

        if (
            hyperlogue.maxReleaseTimeByAgent
                > hyperlogue.submissionEndTime + store.unfundedHyperlogueConfig.MAX_POST_RESULTS_GRACE_OFFSET
        ) {
            _revert(ReleaseTimeCannotAfterMaxOffsetAfterSubmissionEndTime.selector);
        }

        if (hyperlogue.participantFee != 0 || hyperlogue.payoutAmount != 0) {
            _revert(IncorrectHyperlogueType.selector);
        }

        if (hyperlogue.maxParticipants == 0) {
            hyperlogue.maxParticipants = store.unfundedHyperlogueConfig.freeParticipantCount; // Default behaviour
        }

        if (hyperlogue.maxParticipants < store.unfundedHyperlogueConfig.minimumMaxParticipants) {
            _revert(MaxParticipantsBelowMinimumThreshold.selector);
        }

        if (hyperlogue.minimumParticipants > hyperlogue.maxParticipants) {
            _revert(MinimumParticipantsExceedsMaxParticipants.selector);
        }

        store.hyperlogues[id] = hyperlogue;
        emit HyperlogueCreated(id, hyperlogue);
    }

    /// @notice Increases max participants for an unfunded hyperlogue
    /// @param id The id of the Hyperlogue
    /// @param newMaxParticipants The new max participants
    /// @param store The contract storage to mutate
    function increaseMaxParticipants(string calldata id, uint32 newMaxParticipants, Storage storage store) external {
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

        uint32 oldMax = hyperlogue.maxParticipants;

        if (newMaxParticipants <= hyperlogue.maxParticipants) {
            _revert(NewMaxParticipantsMustBeGreaterThanCurrent.selector);
        }

        uint32 additionalParticipants = newMaxParticipants - oldMax;

        _checkGas(true, oldMax, additionalParticipants, store);

        hyperlogue.maxParticipants = newMaxParticipants;

        emit MaxParticipantsIncreased(id, oldMax, newMaxParticipants);
    }

    /// @notice Join an unfunded Hyperlogue
    /// @param id The id of the Hyperlogue
    /// @param store The contract storage to mutate
    function joinHyperlogue(string calldata id, Storage storage store) external {
        if (msg.value > 0) {
            _revert(UnexpectedETHSent.selector);
        }

        Hyperlogue storage hyperlogue = store.hyperlogues[id];

        if (store.rejected[id]) {
            _revert(CannotJoinRejectedHL.selector);
        }

        if (hyperlogue.creator == address(0)) {
            _revert(HyperlogueNotExists.selector);
        }

        if (hyperlogue.creator == msg.sender) {
            _revert(CreatorCannotJoinHyperlogue.selector);
        }

        if (block.timestamp < hyperlogue.submissionStartTime) {
            _revert(CannotJoinBeforeSubmissionStartTime.selector);
        }

        if (store.participants[id].contains(msg.sender)) {
            _revert(AlreadyJoined.selector);
        }

        if (hyperlogue.submissionEndTime < block.timestamp) {
            _revert(CannotJoinAfterSubmissionEndTime.selector);
        }

        if (store.participants[id].length() >= hyperlogue.maxParticipants) {
            _revert(MaxParticipantsReachedForHyperlogue.selector);
        }

        store.participants[id].add(msg.sender);

        emit JoinedHyperlogue(id, msg.sender, 0);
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

        emit HyperlogueRejected(id);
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

    function _checkGas(
        bool trueIfPeriphery,
        uint32 currentMaxParticipants,
        uint32 additionalParticipants,
        Storage storage store
    ) internal view {
        uint256 requiredAdditionalPayment = _calculateAdditionalPaymentForIncreasingMaxParticipants(
            currentMaxParticipants, additionalParticipants, store
        );

        if (trueIfPeriphery) {
            if (msg.value < store.unfundedHyperlogueConfig.initiatorPeripheryPlatformFee + requiredAdditionalPayment) {
                _revert(InsufficientGasSubsidy.selector);
            }
        } else {
            if (msg.value < store.unfundedHyperlogueConfig.initiatorPlatformFee + requiredAdditionalPayment) {
                _revert(InsufficientGasSubsidy.selector);
            }
        }
    }

    /// @notice Calculates ETH payment required for additional unfunded hyperlogue participant slots
    /// @dev Only charges for slots beyond free tier. Formula: (newPaidSlots - currentPaidSlots) × perParticipantFee
    /// @dev Example: Current 10, Add 10, Free 12 → Pay for 8 slots (20 total - 12 free = 8 paid, minus 0 current paid)
    /// @param currentMaxParticipants Current maximum participants (0 when creating new hyperlogue)
    /// @param additionalParticipants Number of participants to add
    /// @param store Contract storage containing free slots config and per-participant fee
    /// @return requiredPayment ETH amount required (0 if all slots are within free tier)
    function _calculateAdditionalPaymentForIncreasingMaxParticipants(
        uint32 currentMaxParticipants,
        uint32 additionalParticipants,
        Storage storage store
    ) internal view returns (uint256 requiredPayment) {
        uint32 freeSlots = store.unfundedHyperlogueConfig.freeParticipantCount;

        uint32 currentPaidSlots = currentMaxParticipants > freeSlots ? currentMaxParticipants - freeSlots : 0;

        uint32 newMaxParticipants = currentMaxParticipants + additionalParticipants;

        uint32 newPaidSlots = newMaxParticipants > freeSlots ? newMaxParticipants - freeSlots : 0;

        requiredPayment = (newPaidSlots - currentPaidSlots) * store.unfundedHyperlogueConfig.perExtraParticipantFee;
    }
}
