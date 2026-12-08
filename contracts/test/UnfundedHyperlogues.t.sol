// SPDX-License-Identifier: AGPL-3.0-only
pragma solidity 0.8.26;

import "forge-std/Test.sol";
import "../src/HyperlogueCreator.sol";
import {ERC1967Proxy} from "@openzeppelin/contracts/proxy/ERC1967/ERC1967Proxy.sol";

/**
 * @title UnfundedHyperloguesTest
 * @notice This test suite covers UNFUNDED Hyperlogues specifically.
 *         Tests creation, max participants, payment logic, and increase functionality.
 */
contract UnfundedHyperloguesTest is Test {
    // -------------------------------------------------------------------------
    // Constants
    // -------------------------------------------------------------------------

    // -------------------------------------------------------------------------
    // Contracts
    // -------------------------------------------------------------------------
    HyperlogueCreator public hyperlogueCreator;

    // -------------------------------------------------------------------------
    // Test Addresses
    // -------------------------------------------------------------------------
    address public owner = address(1);
    address public creator = address(2);
    address public participant1 = address(3);
    address public participant2 = address(4);
    address public relayer = address(uint160(uint256(keccak256("Relayer"))));

    // -------------------------------------------------------------------------
    // Signer keys
    // -------------------------------------------------------------------------
    address public signer = address(0x0d29F1B4A99D865f91FaeC4eaa46503970F21951);
    bytes32 public signerPrivateKey = 0x4c0883a69102937d6231471b5dbb6204fe512961708279bad8e7a866d14db74e;

    // -------------------------------------------------------------------------
    // Setup
    // -------------------------------------------------------------------------
    function setUp() public {
        HyperlogueCreator implementation = new HyperlogueCreator();

        vm.deal(owner, 10 ether);
        vm.deal(creator, 10 ether);

        ERC1967Proxy proxy = new ERC1967Proxy(
            address(implementation),
            abi.encodeCall(
                HyperlogueCreator.initialize,
                (
                    InitializeConfig({
                        owner: owner,
                        signer: signer,
                        upgrader: owner,
                        contributionFeePercentage: uint32(100), // set a sample contributionFeePercentage = 1% (100 / 10,000)
                        minOffsetStartForSubmission: 100,
                        initiatorPlatformFee: 0.0002 ether,
                        participantPlatformFee: 0.0001 ether,
                        initiatorPeripheryPlatformFee: 0.00002 ether,
                        perParticipantFeeForUnfundedHyperlogues: 0.0001 ether
                    })
                )
            )
        );

        hyperlogueCreator = HyperlogueCreator(address(proxy));

        // Set result post relayer
        vm.prank(owner);
        hyperlogueCreator.setResultPostRelayer(relayer);

        // Setup default participants with ETH
        setupParticipant(participant1);
        setupParticipant(participant2);
    }

    // -------------------------------------------------------------------------
    // Helpers
    // -------------------------------------------------------------------------
    function setupParticipant(address participant) internal {
        vm.deal(participant, 1 ether);
    }

    // Helper: Join Unfunded Hyperlogue
    function joinHyperlogueFrom(address participant, string memory hlId) internal {
        uint256 deadline = block.timestamp + 1000;
        bytes32 joinDigest = hyperlogueCreator.getJoinHyperlogueDigest(hlId, participant, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), joinDigest);
        bytes memory joinSignature = abi.encodePacked(r, s, v);

        vm.prank(participant);
        hyperlogueCreator.joinHyperlogue(hlId, 0, joinSignature, deadline);
    }

    function getDefaultUnfundedHyperlogue() internal view returns (Hyperlogue memory) {
        return Hyperlogue({
            hyperlogueType: HyperlogueType.Unfunded,
            creator: creator,
            payoutToken: address(0),
            payoutAmount: 0,
            submissionStartTime: uint48(block.timestamp + 200),
            submissionEndTime: uint48(block.timestamp + 2000),
            maxReleaseTimeByAgent: uint48(block.timestamp + 3000),
            participantFee: 0,
            minimumParticipants: 5,
            agencyFeePercentage: 0,
            agencyFee: 0,
            contributionFee: 0,
            contributionFeePercentage: 0,
            contributionFeesClaimed: false,
            agencyFeesClaimed: false,
            maxParticipants: 12,
            participantToken: address(0),
            rewardClaimDate: uint48(0)
        });
    }

    function createUnfundedHyperlogue(string memory id, Hyperlogue memory hyperlogue)
        internal
        returns (Hyperlogue memory)
    {
        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest(id, hyperlogue, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        // Calculate required ETH
        uint256 requiredEth = _calculateRequiredEth(hyperlogue.maxParticipants);

        vm.prank(creator);
        hyperlogueCreator.createHyperlogue{value: requiredEth}(id, signature, 0, deadline, hyperlogue);
        return hyperlogue;
    }

    function _calculateRequiredEth(uint32 maxParticipants) internal view returns (uint256) {
        uint32 freeSlots = hyperlogueCreator.getFreeParticipantsForUnfundedHyperlogues();
        uint96 perParticipantFee = hyperlogueCreator.getPerParticipantFeeForUnfundedHyperlogues();
        (, uint96 initiatorFee,) = hyperlogueCreator.getInitiatorPlatformFee();

        uint256 requiredEth = initiatorFee;
        if (maxParticipants > freeSlots) {
            requiredEth += (maxParticipants - freeSlots) * perParticipantFee;
        }
        return requiredEth;
    }

    // =========================================================================
    // Positive Tests - Creation
    // =========================================================================

    function test_CreateUnfundedHyperlogue_AllFreeSlots() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();
        h.maxParticipants = 12; // Within free tier (12)

        (, uint96 initiatorFee,) = hyperlogueCreator.getInitiatorPlatformFee();
        uint256 contractEthBefore = address(hyperlogueCreator).balance;

        // Expect event emission
        vm.expectEmit(true, true, true, true, address(hyperlogueCreator));
        emit HyperlogueCreated("unfunded1", h);

        createUnfundedHyperlogue("unfunded1", h);

        Hyperlogue memory stored = hyperlogueCreator.getHyperlogue("unfunded1");

        // Assert basic fields
        assertEq(stored.creator, creator, "Creator address mismatch");
        assertEq(uint8(stored.hyperlogueType), uint8(HyperlogueType.Unfunded), "Hyperlogue type mismatch");
        assertEq(stored.maxParticipants, 12, "Max participants mismatch");

        // Assert unfunded-specific fields are zero
        assertEq(stored.participantFee, 0, "Participant fee should be 0 for unfunded");
        assertEq(stored.payoutAmount, 0, "Payout amount should be 0 for unfunded");
        assertEq(stored.payoutToken, address(0), "Payout token should be 0 for unfunded");
        assertEq(stored.contributionFee, 0, "Contribution fee should be 0 for unfunded");
        assertEq(stored.contributionFeePercentage, 0, "Contribution fee percentage should be 0 for unfunded");
        assertEq(stored.agencyFee, 0, "Agency fee should be 0 for unfunded");
        assertEq(stored.agencyFeePercentage, 0, "Agency fee percentage should be 0 for unfunded");

        // Assert timing fields
        assertEq(stored.submissionStartTime, h.submissionStartTime, "Submission start time mismatch");
        assertEq(stored.submissionEndTime, h.submissionEndTime, "Submission end time mismatch");
        assertEq(stored.maxReleaseTimeByAgent, h.maxReleaseTimeByAgent, "Max release time mismatch");

        // Assert participant requirements
        assertEq(stored.minimumParticipants, h.minimumParticipants, "Minimum participants mismatch");

        // Assert fee claim flags are false
        assertFalse(stored.contributionFeesClaimed, "Contribution fees claimed should be false");
        assertFalse(stored.agencyFeesClaimed, "Agency fees claimed should be false");

        // Assert ETH payment
        uint256 contractEthAfter = address(hyperlogueCreator).balance;
        assertEq(contractEthAfter - contractEthBefore, initiatorFee, "ETH payment mismatch");
    }

    function test_CreateUnfundedHyperlogue_WithPaidSlots() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();
        h.maxParticipants = 20; // 12 free + 8 paid

        uint32 freeSlots = hyperlogueCreator.getFreeParticipantsForUnfundedHyperlogues();
        uint96 perParticipantFee = hyperlogueCreator.getPerParticipantFeeForUnfundedHyperlogues();
        (, uint96 initiatorFee,) = hyperlogueCreator.getInitiatorPlatformFee();

        uint256 expectedPayment = initiatorFee + (20 - freeSlots) * perParticipantFee;
        uint256 contractEthBefore = address(hyperlogueCreator).balance;

        // Expect event emission
        vm.expectEmit(true, true, true, true, address(hyperlogueCreator));
        emit HyperlogueCreated("unfunded2", h);

        createUnfundedHyperlogue("unfunded2", h);

        Hyperlogue memory stored = hyperlogueCreator.getHyperlogue("unfunded2");

        // Assert basic fields
        assertEq(stored.creator, creator, "Creator address mismatch");
        assertEq(uint8(stored.hyperlogueType), uint8(HyperlogueType.Unfunded), "Hyperlogue type mismatch");
        assertEq(stored.maxParticipants, 20, "Max participants mismatch");

        // Assert unfunded-specific fields are zero
        assertEq(stored.participantFee, 0, "Participant fee should be 0 for unfunded");
        assertEq(stored.payoutAmount, 0, "Payout amount should be 0 for unfunded");
        assertEq(stored.payoutToken, address(0), "Payout token should be 0 for unfunded");

        // Assert timing fields
        assertEq(stored.submissionStartTime, h.submissionStartTime, "Submission start time mismatch");
        assertEq(stored.submissionEndTime, h.submissionEndTime, "Submission end time mismatch");

        // Assert participant requirements
        assertEq(stored.minimumParticipants, h.minimumParticipants, "Minimum participants mismatch");

        // Assert fee claim flags are false
        assertFalse(stored.contributionFeesClaimed, "Contribution fees claimed should be false");
        assertFalse(stored.agencyFeesClaimed, "Agency fees claimed should be false");

        // Assert ETH payment (initiator fee + paid slots)
        uint256 contractEthAfter = address(hyperlogueCreator).balance;
        assertEq(contractEthAfter - contractEthBefore, expectedPayment, "ETH payment mismatch for paid slots");
    }

    function test_CreateUnfundedHyperlogue_LargeMaxParticipants() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();
        h.maxParticipants = 100; // 12 free + 88 paid

        createUnfundedHyperlogue("unfunded4", h);

        Hyperlogue memory stored = hyperlogueCreator.getHyperlogue("unfunded4");
        assertEq(stored.maxParticipants, 100);
    }

    // =========================================================================
    // Negative Tests - Creation Validation
    // =========================================================================

    function test_CreateUnfundedHyperlogue_WithZeroDefaultsToFreeSlots() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();
        h.maxParticipants = 0; // Pass 0 to use default

        uint32 expectedDefault = hyperlogueCreator.getFreeParticipantsForUnfundedHyperlogues();
        createUnfundedHyperlogue("unfunded_zero", h);

        Hyperlogue memory stored = hyperlogueCreator.getHyperlogue("unfunded_zero");
        assertEq(stored.maxParticipants, expectedDefault, "Should default to free slots (12)");
        assertEq(stored.creator, creator, "Creator should be set");
        assertEq(uint8(stored.hyperlogueType), uint8(HyperlogueType.Unfunded), "Type should be unfunded");
    }

    function test_RevertWhen_MaxParticipantsBelowMinimum() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();
        h.maxParticipants = 10; // Below minimum (12)

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test_below_min", h, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        uint256 requiredEth = _calculateRequiredEth(10);
        vm.prank(creator);
        vm.expectRevert(MaxParticipantsBelowMinimumThreshold.selector);
        hyperlogueCreator.createHyperlogue{value: requiredEth}("test_below_min", signature, 0, deadline, h);
    }

    function test_RevertWhen_ParticipantFeeNotZero() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();
        h.participantFee = 100 * 1e6; // Should be 0 for unfunded

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test2", h, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        (, uint96 initiatorFee,) = hyperlogueCreator.getInitiatorPlatformFee();
        vm.prank(creator);
        vm.expectRevert(IncorrectHyperlogueType.selector);
        hyperlogueCreator.createHyperlogue{value: initiatorFee}("test2", signature, 0, deadline, h);
    }

    function test_RevertWhen_PayoutAmountNotZero() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();
        h.payoutAmount = 1000 * 1e6; // Should be 0 for unfunded

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test3", h, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        (, uint96 initiatorFee,) = hyperlogueCreator.getInitiatorPlatformFee();
        vm.prank(creator);
        vm.expectRevert(IncorrectHyperlogueType.selector);
        hyperlogueCreator.createHyperlogue{value: initiatorFee}("test3", signature, 0, deadline, h);
    }

    function test_RevertWhen_MinimumParticipantsExceedsMaxParticipants() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();
        h.minimumParticipants = 30;
        h.maxParticipants = 15; // Min > Max - invalid configuration

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test3a", h, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        uint256 requiredEth = _calculateRequiredEth(h.maxParticipants);
        vm.prank(creator);
        vm.expectRevert(MinimumParticipantsExceedsMaxParticipants.selector);
        hyperlogueCreator.createHyperlogue{value: requiredEth}("test3a", signature, 0, deadline, h);
    }

    function test_RevertWhen_InsufficientEthSent_WithPaidSlots() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();
        h.maxParticipants = 20; // Requires payment for 8 slots

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test4", h, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        (, uint96 initiatorFee,) = hyperlogueCreator.getInitiatorPlatformFee();
        // Send only initiator fee, not enough for paid slots
        vm.prank(creator);
        vm.expectRevert(InsufficientGasSubsidy.selector);
        hyperlogueCreator.createHyperlogue{value: initiatorFee}("test4", signature, 0, deadline, h);
    }

    function test_RevertWhen_InsufficientEthSent_OffByOne() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();
        h.maxParticipants = 20;

        bytes memory signature;
        uint256 deadline = block.timestamp + 1000;

        {
            bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test5", h, deadline);
            (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
            signature = abi.encodePacked(r, s, v);
        }

        uint256 requiredEth;
        {
            uint32 freeSlots = hyperlogueCreator.getFreeParticipantsForUnfundedHyperlogues();
            uint96 perParticipantFee = hyperlogueCreator.getPerParticipantFeeForUnfundedHyperlogues();
            (, uint96 initiatorFee,) = hyperlogueCreator.getInitiatorPlatformFee();
            requiredEth = initiatorFee + (20 - freeSlots) * perParticipantFee;
        }

        vm.prank(creator);
        vm.expectRevert(InsufficientGasSubsidy.selector);
        hyperlogueCreator.createHyperlogue{value: requiredEth - 1}("test5", signature, 0, deadline, h);
    }

    // =========================================================================
    // Negative Tests - Timing Validation
    // =========================================================================

    function test_RevertWhen_SubmissionStartTimeInPast() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();
        h.submissionStartTime = uint48(block.timestamp - 1); // In the past

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test6", h, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        uint256 requiredEth = _calculateRequiredEth(h.maxParticipants);
        vm.prank(creator);
        vm.expectRevert(StartTimeCannotBeInPast.selector);
        hyperlogueCreator.createHyperlogue{value: requiredEth}("test6", signature, 0, deadline, h);
    }

    function test_RevertWhen_SubmissionStartTimeLessThanMinOffset() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();
        h.submissionStartTime = uint48(block.timestamp + 99); // Less than minOffset (100)

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test7", h, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        uint256 requiredEth = _calculateRequiredEth(h.maxParticipants);
        vm.prank(creator);
        vm.expectRevert(StartTimeCannotBeInPast.selector);
        hyperlogueCreator.createHyperlogue{value: requiredEth}("test7", signature, 0, deadline, h);
    }

    function test_RevertWhen_DeadlineInPast() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();

        // Set deadline in the past
        uint256 deadline = block.timestamp - 1;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test_deadline", h, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        uint256 requiredEth = _calculateRequiredEth(h.maxParticipants);

        vm.prank(creator);
        vm.expectRevert(DeadlineInPast.selector);
        hyperlogueCreator.createHyperlogue{value: requiredEth}("test_deadline", signature, 0, deadline, h);
    }

    // =========================================================================
    // Positive Tests - Increase Max Participants
    // =========================================================================

    function test_IncreaseMaxParticipants_WithinFreeTier() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();
        h.maxParticipants = 12;
        createUnfundedHyperlogue("unfunded_inc1", h);

        // Increase from 12 to 15 (3 paid slots)
        uint96 perParticipantFee = hyperlogueCreator.getPerParticipantFeeForUnfundedHyperlogues();
        (, uint96 periphery,) = hyperlogueCreator.getInitiatorPeripheryPlatformFee();
        uint256 requiredPayment = 3 * perParticipantFee + periphery;

        vm.prank(creator);
        hyperlogueCreator.increaseMaxParticipants{value: requiredPayment}("unfunded_inc1", 15);

        Hyperlogue memory stored = hyperlogueCreator.getHyperlogue("unfunded_inc1");
        assertEq(stored.maxParticipants, 15);
    }

    function test_IncreaseMaxParticipants_FromFreeToPartiallyPaid() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();
        h.maxParticipants = 12;
        createUnfundedHyperlogue("unfunded_inc2", h);

        // Increase from 12 to 20 (8 paid)
        uint32 freeSlots = hyperlogueCreator.getFreeParticipantsForUnfundedHyperlogues();
        uint96 perParticipantFee = hyperlogueCreator.getPerParticipantFeeForUnfundedHyperlogues();
        (, uint96 periphery,) = hyperlogueCreator.getInitiatorPeripheryPlatformFee();
        uint256 requiredPayment = (20 - freeSlots) * perParticipantFee + periphery; // 8 * 0.0001 ETH + periphery

        vm.prank(creator);
        hyperlogueCreator.increaseMaxParticipants{value: requiredPayment}("unfunded_inc2", 20);

        Hyperlogue memory stored = hyperlogueCreator.getHyperlogue("unfunded_inc2");
        assertEq(stored.maxParticipants, 20);
    }

    function test_IncreaseMaxParticipants_BothInPaidTier() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();
        h.maxParticipants = 20;
        createUnfundedHyperlogue("unfunded_inc3", h);

        // Increase from 20 to 30 (all 10 additional are paid)
        (, uint96 periphery,) = hyperlogueCreator.getInitiatorPeripheryPlatformFee();
        uint256 requiredPayment = 10 * hyperlogueCreator.getPerParticipantFeeForUnfundedHyperlogues() + periphery;

        vm.prank(creator);
        hyperlogueCreator.increaseMaxParticipants{value: requiredPayment}("unfunded_inc3", 30);

        Hyperlogue memory stored = hyperlogueCreator.getHyperlogue("unfunded_inc3");
        assertEq(stored.maxParticipants, 30);
    }

    function test_IncreaseMaxParticipants_EmitsEvent() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();
        h.maxParticipants = 12;
        createUnfundedHyperlogue("unfunded_inc4", h);

        uint32 freeSlots = hyperlogueCreator.getFreeParticipantsForUnfundedHyperlogues();
        uint96 perParticipantFee = hyperlogueCreator.getPerParticipantFeeForUnfundedHyperlogues();
        (, uint96 periphery,) = hyperlogueCreator.getInitiatorPeripheryPlatformFee();
        uint256 expectedPayment = (20 - freeSlots) * perParticipantFee + periphery;

        vm.expectEmit(true, true, true, true, address(hyperlogueCreator));
        emit MaxParticipantsIncreased("unfunded_inc4", 12, 20);

        vm.prank(creator);
        hyperlogueCreator.increaseMaxParticipants{value: expectedPayment}("unfunded_inc4", 20);
    }

    // =========================================================================
    // Negative Tests - Increase Max Participants
    // =========================================================================

    function test_RevertWhen_IncreaseMaxParticipants_NotCreator() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();
        h.maxParticipants = 12;
        createUnfundedHyperlogue("unfunded_inc5", h);

        address notCreator = address(999);
        vm.deal(notCreator, 1 ether);

        // Calculate required payment to pass gas check
        uint32 freeSlots = hyperlogueCreator.getFreeParticipantsForUnfundedHyperlogues();
        uint96 perParticipantFee = hyperlogueCreator.getPerParticipantFeeForUnfundedHyperlogues();
        (, uint96 periphery,) = hyperlogueCreator.getInitiatorPeripheryPlatformFee();
        uint256 requiredPayment = (20 - freeSlots) * perParticipantFee + periphery;

        vm.prank(notCreator);
        vm.expectRevert(SenderNotHyperlogueCreator.selector);
        hyperlogueCreator.increaseMaxParticipants{value: requiredPayment}("unfunded_inc5", 20);
    }

    function test_RevertWhen_IncreaseMaxParticipants_AfterSubmissionEndTime() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();
        h.maxParticipants = 12;
        createUnfundedHyperlogue("unfunded_inc6", h);

        // Warp to after submission end time
        vm.warp(h.submissionEndTime + 1);

        // Calculate required payment to pass gas check
        uint32 freeSlots = hyperlogueCreator.getFreeParticipantsForUnfundedHyperlogues();
        uint96 perParticipantFee = hyperlogueCreator.getPerParticipantFeeForUnfundedHyperlogues();
        (, uint96 periphery,) = hyperlogueCreator.getInitiatorPeripheryPlatformFee();
        uint256 requiredPayment = (20 - freeSlots) * perParticipantFee + periphery;

        vm.prank(creator);
        vm.expectRevert(CannotIncreaseMaxParticipantsAfterSubmissionEndTime.selector);
        hyperlogueCreator.increaseMaxParticipants{value: requiredPayment}("unfunded_inc6", 20);
    }

    function test_RevertWhen_IncreaseMaxParticipants_NewNotGreaterThanCurrent() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();
        h.maxParticipants = 20;
        createUnfundedHyperlogue("unfunded_inc7", h);

        vm.prank(creator);
        vm.expectRevert(NewMaxParticipantsMustBeGreaterThanCurrent.selector);
        hyperlogueCreator.increaseMaxParticipants{value: 0.00002 ether}("unfunded_inc7", 20); // Same as current
    }

    function test_RevertWhen_IncreaseMaxParticipants_DecreaseForbidden() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();
        h.maxParticipants = 20;
        createUnfundedHyperlogue("unfunded_inc8", h);

        // Send any valid payment (doesn't matter since this will revert on validation)
        (, uint96 periphery,) = hyperlogueCreator.getInitiatorPeripheryPlatformFee();

        vm.prank(creator);
        vm.expectRevert(NewMaxParticipantsMustBeGreaterThanCurrent.selector);
        hyperlogueCreator.increaseMaxParticipants{value: periphery}("unfunded_inc8", 10); // Trying to decrease
    }

    function test_RevertWhen_IncreaseMaxParticipants_InsufficientPayment() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();
        h.maxParticipants = 12;
        createUnfundedHyperlogue("unfunded_inc9", h);

        uint32 freeSlots = hyperlogueCreator.getFreeParticipantsForUnfundedHyperlogues();
        uint96 perParticipantFee = hyperlogueCreator.getPerParticipantFeeForUnfundedHyperlogues();
        (, uint96 periphery,) = hyperlogueCreator.getInitiatorPeripheryPlatformFee();
        uint256 requiredPayment = (20 - freeSlots) * perParticipantFee + periphery;

        vm.prank(creator);
        vm.expectRevert(InsufficientGasSubsidy.selector);
        hyperlogueCreator.increaseMaxParticipants{value: requiredPayment - 1}("unfunded_inc9", 20);
    }

    function test_RevertWhen_IncreaseMaxParticipants_HyperlogueNotExists() public {
        vm.prank(creator);
        vm.expectRevert(HyperlogueNotExists.selector);
        hyperlogueCreator.increaseMaxParticipants{value: 0.00002 ether}("nonexistent", 20);
    }

    function test_RevertWhen_IncreaseMaxParticipants_WithoutPeripheryFee() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();
        h.maxParticipants = 12;
        createUnfundedHyperlogue("unfunded_inc_periphery_revert", h);

        uint32 freeSlots = hyperlogueCreator.getFreeParticipantsForUnfundedHyperlogues();
        uint96 perParticipantFee = hyperlogueCreator.getPerParticipantFeeForUnfundedHyperlogues();
        uint256 deltaPaid = 15 > freeSlots ? (15 - freeSlots) : 0;
        uint256 paymentWithoutPeriphery = deltaPaid * perParticipantFee;

        vm.prank(creator);
        vm.expectRevert(InsufficientGasSubsidy.selector);
        hyperlogueCreator.increaseMaxParticipants{value: paymentWithoutPeriphery}("unfunded_inc_periphery_revert", 15);
    }

    // =========================================================================
    // Edge Cases
    // =========================================================================

    function test_IncreaseMaxParticipants_MultipleIncreases() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();
        h.maxParticipants = 12;
        createUnfundedHyperlogue("unfunded_inc10", h);

        // First increase: 12 -> 15 (3 paid slots)
        uint96 perParticipantFee = hyperlogueCreator.getPerParticipantFeeForUnfundedHyperlogues();
        (, uint96 periphery,) = hyperlogueCreator.getInitiatorPeripheryPlatformFee();
        uint256 requiredPayment1 = 3 * perParticipantFee + periphery;

        vm.prank(creator);
        hyperlogueCreator.increaseMaxParticipants{value: requiredPayment1}("unfunded_inc10", 15);

        Hyperlogue memory stored1 = hyperlogueCreator.getHyperlogue("unfunded_inc10");
        assertEq(stored1.maxParticipants, 15);

        // Second increase: 15 -> 20 (5 more paid slots)
        uint256 requiredPayment2 = 5 * perParticipantFee + periphery;

        vm.prank(creator);
        hyperlogueCreator.increaseMaxParticipants{value: requiredPayment2}("unfunded_inc10", 20);

        Hyperlogue memory stored2 = hyperlogueCreator.getHyperlogue("unfunded_inc10");
        assertEq(stored2.maxParticipants, 20);

        // Third increase: 20 -> 30 (10 more paid slots)
        uint256 requiredPayment3 = 10 * perParticipantFee + periphery;

        vm.prank(creator);
        hyperlogueCreator.increaseMaxParticipants{value: requiredPayment3}("unfunded_inc10", 30);

        Hyperlogue memory stored3 = hyperlogueCreator.getHyperlogue("unfunded_inc10");
        assertEq(stored3.maxParticipants, 30);
    }

    function test_IncreaseMaxParticipants_OverpaymentAccepted() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();
        h.maxParticipants = 12;
        createUnfundedHyperlogue("unfunded_inc11", h);

        uint32 freeSlots = hyperlogueCreator.getFreeParticipantsForUnfundedHyperlogues();
        uint96 perParticipantFee = hyperlogueCreator.getPerParticipantFeeForUnfundedHyperlogues();
        (, uint96 periphery,) = hyperlogueCreator.getInitiatorPeripheryPlatformFee();
        uint256 requiredPayment = (20 - freeSlots) * perParticipantFee + periphery;

        // Send more than required
        vm.prank(creator);
        hyperlogueCreator.increaseMaxParticipants{value: requiredPayment * 2}("unfunded_inc11", 20);

        Hyperlogue memory stored = hyperlogueCreator.getHyperlogue("unfunded_inc11");
        assertEq(stored.maxParticipants, 20);
    }

    function test_RevertWhen_IncreaseMaxParticipants_Unfunded_Rejected() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();
        h.maxParticipants = 12;
        createUnfundedHyperlogue("unfunded_inc_rejected", h);

        // Reject the hyperlogue
        vm.prank(owner);
        hyperlogueCreator.rejectHyperlogue("unfunded_inc_rejected");

        uint96 perParticipantFee = hyperlogueCreator.getPerParticipantFeeForUnfundedHyperlogues();
        (, uint96 periphery,) = hyperlogueCreator.getInitiatorPeripheryPlatformFee();
        uint256 requiredPayment = 3 * perParticipantFee + periphery;

        vm.prank(creator);
        vm.expectRevert(HLAlreadyRejected.selector);
        hyperlogueCreator.increaseMaxParticipants{value: requiredPayment}("unfunded_inc_rejected", 15);
    }

    // =========================================================================
    // Payment Calculation Edge Cases
    // =========================================================================

    function test_PaymentCalculation_ExactlyAtFreeLimit() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();
        h.maxParticipants = 12; // Exactly at free limit

        uint256 contractEthBefore = address(hyperlogueCreator).balance;

        createUnfundedHyperlogue("unfunded_pay1", h);

        // Should only pay initiator fee, no extra
        (, uint96 expectedFee,) = hyperlogueCreator.getInitiatorPlatformFee();
        assertEq(address(hyperlogueCreator).balance - contractEthBefore, expectedFee);
    }

    function test_PaymentCalculation_OneAboveFreeLimit() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();
        h.maxParticipants = 13; // 1 above free limit

        (, uint96 initiatorFee,) = hyperlogueCreator.getInitiatorPlatformFee();
        uint256 expectedPayment = initiatorFee + hyperlogueCreator.getPerParticipantFeeForUnfundedHyperlogues();
        uint256 contractEthBefore = address(hyperlogueCreator).balance;

        createUnfundedHyperlogue("unfunded_pay2", h);

        assertEq(address(hyperlogueCreator).balance - contractEthBefore, expectedPayment);
    }

    function test_IncreasePaymentCalculation_FromFreeToPaid() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();
        h.maxParticipants = 12;
        createUnfundedHyperlogue("unfunded_pay3", h);

        // Increase to 15 (3 paid slots needed: 15 - 12 = 3)
        (, uint96 periphery,) = hyperlogueCreator.getInitiatorPeripheryPlatformFee();
        uint256 requiredPayment = 3 * hyperlogueCreator.getPerParticipantFeeForUnfundedHyperlogues() + periphery;

        vm.prank(creator);
        hyperlogueCreator.increaseMaxParticipants{value: requiredPayment}("unfunded_pay3", 15);

        Hyperlogue memory stored = hyperlogueCreator.getHyperlogue("unfunded_pay3");
        assertEq(stored.maxParticipants, 15);
    }

    // =========================================================================
    // Integration Tests - Multiple Hyperlogues
    // =========================================================================

    function test_CreateMultipleDifferentIds() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();

        // Create 5 different hyperlogues
        for (uint256 i = 0; i < 5; i++) {
            string memory id = string(abi.encodePacked("unfunded", vm.toString(i)));
            createUnfundedHyperlogue(id, h);
        }

        // Verify all exist and are independent
        for (uint256 i = 0; i < 5; i++) {
            string memory id = string(abi.encodePacked("unfunded", vm.toString(i)));
            Hyperlogue memory stored = hyperlogueCreator.getHyperlogue(id);
            assertEq(stored.creator, creator, "Each hyperlogue should exist independently");
            assertEq(stored.maxParticipants, h.maxParticipants, "Max participants should match");
        }
    }

    function test_WithEmptyStringId() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("", h, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        uint256 requiredEth = _calculateRequiredEth(h.maxParticipants);
        vm.prank(creator);
        hyperlogueCreator.createHyperlogue{value: requiredEth}("", signature, 0, deadline, h);

        Hyperlogue memory stored = hyperlogueCreator.getHyperlogue("");
        assertEq(stored.creator, creator, "Should accept empty string as ID");
    }

    // =========================================================================
    // Join Hyperlogue Tests - Unfunded
    // =========================================================================

    function test_JoinUnfundedHyperlogue_Success() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();
        createUnfundedHyperlogue("unfunded_join1", h);

        vm.expectEmit(true, true, true, true, address(hyperlogueCreator));
        emit JoinedHyperlogue("unfunded_join1", participant1, 0);

        vm.warp(h.submissionStartTime + 1);
        joinHyperlogueFrom(participant1, "unfunded_join1");

        address[] memory participants = hyperlogueCreator.getParticipants("unfunded_join1");
        assertEq(participants.length, 1);
        assertEq(participants[0], participant1);
    }

    function test_JoinUnfundedHyperlogue_MultipleParticipants() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();
        h.maxParticipants = 20;
        createUnfundedHyperlogue("unfunded_join2", h);

        vm.warp(h.submissionStartTime + 1);

        // Join with participant1 and participant2
        joinHyperlogueFrom(participant1, "unfunded_join2");
        joinHyperlogueFrom(participant2, "unfunded_join2");

        address[] memory participants = hyperlogueCreator.getParticipants("unfunded_join2");
        assertEq(participants.length, 2);
    }

    function test_RevertWhen_JoinUnfundedNonexistent() public {
        uint256 deadline = block.timestamp + 1000;
        bytes32 joinDigest = hyperlogueCreator.getJoinHyperlogueDigest("nonexistent", participant1, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), joinDigest);
        bytes memory joinSignature = abi.encodePacked(r, s, v);

        vm.prank(participant1);
        vm.expectRevert(InsufficientGasSubsidy.selector);
        hyperlogueCreator.joinHyperlogue("nonexistent", 0, joinSignature, deadline);
    }

    function test_RevertWhen_JoinUnfundedWithInvalidSignature() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();
        createUnfundedHyperlogue("unfunded_join3", h);

        bytes memory invalidSignature = new bytes(65);
        uint256 deadline = block.timestamp + 1000;

        vm.warp(h.submissionStartTime + 1);
        vm.prank(participant1);
        vm.expectRevert(InvalidJoinSignature.selector);
        hyperlogueCreator.joinHyperlogue("unfunded_join3", 0, invalidSignature, deadline);
    }

    function test_RevertWhen_JoinUnfundedWithExpiredSignature() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();
        createUnfundedHyperlogue("unfunded_join4", h);

        uint256 deadline = block.timestamp + 100;
        bytes32 joinDigest = hyperlogueCreator.getJoinHyperlogueDigest("unfunded_join4", participant1, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), joinDigest);
        bytes memory joinSignature = abi.encodePacked(r, s, v);

        vm.warp(deadline + 1);
        vm.prank(participant1);
        vm.expectRevert(DeadlineInPast.selector);
        hyperlogueCreator.joinHyperlogue("unfunded_join4", 0, joinSignature, deadline);
    }

    function test_RevertWhen_JoinUnfundedTwice() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();
        createUnfundedHyperlogue("unfunded_join5", h);

        vm.warp(h.submissionStartTime + 1);
        joinHyperlogueFrom(participant1, "unfunded_join5");

        uint256 deadline = block.timestamp + 1000;
        bytes32 joinDigest = hyperlogueCreator.getJoinHyperlogueDigest("unfunded_join5", participant1, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), joinDigest);
        bytes memory joinSignature = abi.encodePacked(r, s, v);

        vm.prank(participant1);
        vm.expectRevert(AlreadyJoined.selector);
        hyperlogueCreator.joinHyperlogue("unfunded_join5", 0, joinSignature, deadline);
    }

    function test_RevertWhen_JoinUnfundedAfterSubmissionEndTime() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();
        createUnfundedHyperlogue("unfunded_join6", h);

        uint256 deadline = block.timestamp + 10000;
        bytes32 joinDigest = hyperlogueCreator.getJoinHyperlogueDigest("unfunded_join6", participant1, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), joinDigest);
        bytes memory joinSignature = abi.encodePacked(r, s, v);

        vm.warp(h.submissionEndTime + 1);
        vm.prank(participant1);
        vm.expectRevert(CannotJoinAfterSubmissionEndTime.selector);
        hyperlogueCreator.joinHyperlogue("unfunded_join6", 0, joinSignature, deadline);
    }

    function test_RevertWhen_JoinUnfundedWithMaxParticipantsReached() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();
        h.maxParticipants = 13; // 1 above free tier
        createUnfundedHyperlogue("unfunded_join7", h);

        vm.warp(h.submissionStartTime + 1);

        // Fill to max
        for (uint256 i = 0; i < 13; i++) {
            address participant = address(uint160(0x900 + i));
            vm.deal(participant, 1 ether);

            uint256 deadline = block.timestamp + 1000;
            bytes32 joinDigest = hyperlogueCreator.getJoinHyperlogueDigest("unfunded_join7", participant, deadline);
            (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), joinDigest);
            bytes memory joinSignature = abi.encodePacked(r, s, v);

            vm.prank(participant);
            hyperlogueCreator.joinHyperlogue("unfunded_join7", 0, joinSignature, deadline);
        }

        // Try to join when full
        address participant = address(0x90D);
        vm.deal(participant, 1 ether);

        uint256 deadline = block.timestamp + 1000;
        bytes32 joinDigest = hyperlogueCreator.getJoinHyperlogueDigest("unfunded_join7", participant, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), joinDigest);
        bytes memory joinSignature = abi.encodePacked(r, s, v);

        vm.prank(participant);
        vm.expectRevert(MaxParticipantsReachedForHyperlogue.selector);
        hyperlogueCreator.joinHyperlogue("unfunded_join7", 0, joinSignature, deadline);
    }

    function test_RevertWhen_JoinUnfundedWithETHSent() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();
        createUnfundedHyperlogue("unfunded_join_eth", h);

        uint256 deadline = block.timestamp + 1000;
        bytes32 joinDigest = hyperlogueCreator.getJoinHyperlogueDigest("unfunded_join_eth", participant1, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), joinDigest);
        bytes memory joinSignature = abi.encodePacked(r, s, v);

        vm.warp(h.submissionStartTime + 1);
        vm.prank(participant1);
        vm.expectRevert(UnexpectedETHSent.selector);
        hyperlogueCreator.joinHyperlogue{value: 0.0001 ether}("unfunded_join_eth", 0, joinSignature, deadline);
    }

    // =========================================================================
    // Additional Edge Cases for Join
    // =========================================================================

    function test_JoinUnfundedHyperlogue_AtSubmissionStartTime() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();
        createUnfundedHyperlogue("unfunded_join8", h);

        // Join exactly at submission start time
        vm.warp(h.submissionStartTime);
        joinHyperlogueFrom(participant1, "unfunded_join8");

        address[] memory participants = hyperlogueCreator.getParticipants("unfunded_join8");
        assertEq(participants.length, 1);
    }

    function test_JoinUnfundedHyperlogue_JustBeforeSubmissionEndTime() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();
        createUnfundedHyperlogue("unfunded_join9", h);

        // Join 1 second before submission end time
        vm.warp(h.submissionEndTime - 1);
        joinHyperlogueFrom(participant1, "unfunded_join9");

        address[] memory participants = hyperlogueCreator.getParticipants("unfunded_join9");
        assertEq(participants.length, 1);
    }

    function test_JoinUnfundedHyperlogue_AfterIncreasingMaxParticipants() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();
        h.maxParticipants = 12;
        createUnfundedHyperlogue("unfunded_join10", h);

        vm.warp(h.submissionStartTime + 1);

        // Fill to initial max
        for (uint256 i = 0; i < 12; i++) {
            address participant = address(uint160(0xc00 + i));
            vm.deal(participant, 1 ether);

            uint256 deadline = block.timestamp + 1000;
            bytes32 joinDigest = hyperlogueCreator.getJoinHyperlogueDigest("unfunded_join10", participant, deadline);
            (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), joinDigest);
            bytes memory joinSignature = abi.encodePacked(r, s, v);

            vm.prank(participant);
            hyperlogueCreator.joinHyperlogue("unfunded_join10", 0, joinSignature, deadline);
        }

        // Increase max participants
        uint96 perParticipantFee = hyperlogueCreator.getPerParticipantFeeForUnfundedHyperlogues();
        (, uint96 periphery,) = hyperlogueCreator.getInitiatorPeripheryPlatformFee();
        uint256 requiredPayment = 3 * perParticipantFee + periphery;
        vm.prank(creator);
        hyperlogueCreator.increaseMaxParticipants{value: requiredPayment}("unfunded_join10", 15);

        // Join with 3 more participants
        for (uint256 i = 12; i < 15; i++) {
            address participant = address(uint160(0xc00 + i));
            vm.deal(participant, 1 ether);

            uint256 deadline = block.timestamp + 1000;
            bytes32 joinDigest = hyperlogueCreator.getJoinHyperlogueDigest("unfunded_join10", participant, deadline);
            (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), joinDigest);
            bytes memory joinSignature = abi.encodePacked(r, s, v);

            vm.prank(participant);
            hyperlogueCreator.joinHyperlogue("unfunded_join10", 0, joinSignature, deadline);
        }

        address[] memory participants = hyperlogueCreator.getParticipants("unfunded_join10");
        assertEq(participants.length, 15);
    }

    function test_RevertWhen_CreatorTriesToJoinOwnUnfundedHyperlogue() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();
        createUnfundedHyperlogue("unfunded_join11", h);

        uint256 deadline = block.timestamp + 1000;
        bytes32 joinDigest = hyperlogueCreator.getJoinHyperlogueDigest("unfunded_join11", creator, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), joinDigest);
        bytes memory joinSignature = abi.encodePacked(r, s, v);

        vm.warp(h.submissionStartTime + 1);
        vm.prank(creator);
        vm.expectRevert(CreatorCannotJoinHyperlogue.selector);
        hyperlogueCreator.joinHyperlogue("unfunded_join11", 0, joinSignature, deadline);
    }

    function test_JoinUnfundedHyperlogue_VerifyNoTokenTransfer() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();
        createUnfundedHyperlogue("unfunded_join12", h);

        vm.warp(h.submissionStartTime + 1);
        joinHyperlogueFrom(participant1, "unfunded_join12");

        // Verify no amount was recorded (unfunded = no token transfers)
        assertEq(
            hyperlogueCreator.getHyperlogueAmountPaid("unfunded_join12", participant1),
            0,
            "No tokens should be recorded"
        );
    }

    function test_RevertWhen_JoinUnfundedBeforeSubmissionStart() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();
        createUnfundedHyperlogue("unfunded_join13", h);

        uint256 deadline = block.timestamp + 1000;
        bytes32 joinDigest = hyperlogueCreator.getJoinHyperlogueDigest("unfunded_join13", participant1, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), joinDigest);
        bytes memory joinSignature = abi.encodePacked(r, s, v);

        // Try to join before submission start time
        vm.warp(h.submissionStartTime - 1);
        vm.prank(participant1);
        vm.expectRevert(CannotJoinBeforeSubmissionStartTime.selector);
        hyperlogueCreator.joinHyperlogue("unfunded_join13", 0, joinSignature, deadline);
    }

    function test_JoinUnfundedHyperlogue_FillExactlyToMaxParticipants() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();
        h.maxParticipants = 15;
        createUnfundedHyperlogue("unfunded_join14", h);

        vm.warp(h.submissionStartTime + 1);

        // Fill exactly to max
        for (uint256 i = 0; i < 15; i++) {
            address participant = address(uint160(0xf00 + i));
            vm.deal(participant, 1 ether);

            uint256 deadline = block.timestamp + 1000;
            bytes32 joinDigest = hyperlogueCreator.getJoinHyperlogueDigest("unfunded_join14", participant, deadline);
            (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), joinDigest);
            bytes memory joinSignature = abi.encodePacked(r, s, v);

            vm.prank(participant);
            hyperlogueCreator.joinHyperlogue("unfunded_join14", 0, joinSignature, deadline);
        }

        address[] memory participants = hyperlogueCreator.getParticipants("unfunded_join14");
        assertEq(participants.length, 15, "Should have exactly max participants");
    }

    // =========================================================================
    // Reject Hyperlogue Tests - Unfunded
    // =========================================================================

    function test_rejectUnfundedHyperlogue_success() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();
        createUnfundedHyperlogue("reject_unfunded1", h);

        // Reject before submission starts
        vm.prank(owner);
        hyperlogueCreator.rejectHyperlogue("reject_unfunded1");

        // Verify hyperlogue is marked as rejected
        assertTrue(
            hyperlogueCreator.isHyperlogueRejected("reject_unfunded1"), "Hyperlogue should be marked as rejected"
        );
    }

    function test_rejectUnfundedHyperlogue_cannotJoinAfterRejection() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();
        createUnfundedHyperlogue("reject_unfunded3", h);

        // Reject the hyperlogue
        vm.prank(owner);
        hyperlogueCreator.rejectHyperlogue("reject_unfunded3");

        // Verify hyperlogue is marked as rejected
        assertTrue(
            hyperlogueCreator.isHyperlogueRejected("reject_unfunded3"), "Hyperlogue should be marked as rejected"
        );

        // Try to join after rejection
        vm.warp(h.submissionStartTime + 1);

        uint256 deadline = block.timestamp + 1000;
        bytes32 joinDigest = hyperlogueCreator.getJoinHyperlogueDigest("reject_unfunded3", participant1, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), joinDigest);
        bytes memory joinSignature = abi.encodePacked(r, s, v);

        vm.prank(participant1);
        vm.expectRevert(CannotJoinRejectedHL.selector);
        hyperlogueCreator.joinHyperlogue("reject_unfunded3", 0, joinSignature, deadline);
    }

    function test_RevertWhen_rejectUnfundedNonexistent() public {
        vm.prank(owner);
        vm.expectRevert(HyperlogueNotExists.selector);
        hyperlogueCreator.rejectHyperlogue("nonexistent_unfunded");
    }

    function test_RevertWhen_rejectUnfundedAfterSubmissionStartTime() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();
        createUnfundedHyperlogue("reject_unfunded4", h);

        // Warp to after submission start time
        vm.warp(h.submissionStartTime + 1);

        vm.prank(owner);
        vm.expectRevert(CannotRejectAfterSubmissionStartTime.selector);
        hyperlogueCreator.rejectHyperlogue("reject_unfunded4");
    }

    function test_RevertWhen_rejectUnfundedAtSubmissionStartTime() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();
        createUnfundedHyperlogue("reject_unfunded5", h);

        // Warp to exactly submission start time
        vm.warp(h.submissionStartTime);

        vm.prank(owner);
        vm.expectRevert(CannotRejectAfterSubmissionStartTime.selector);
        hyperlogueCreator.rejectHyperlogue("reject_unfunded5");
    }

    function test_RevertWhen_rejectUnfundedAlreadyRejected() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();
        createUnfundedHyperlogue("reject_unfunded6", h);

        vm.startPrank(owner);
        hyperlogueCreator.rejectHyperlogue("reject_unfunded6");

        // Verify hyperlogue is marked as rejected
        assertTrue(
            hyperlogueCreator.isHyperlogueRejected("reject_unfunded6"), "Hyperlogue should be marked as rejected"
        );

        // Try to reject again
        vm.expectRevert(HLAlreadyRejected.selector);
        hyperlogueCreator.rejectHyperlogue("reject_unfunded6");
        vm.stopPrank();
    }

    function test_RevertWhen_rejectUnfundedNotMaintainer() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();
        createUnfundedHyperlogue("reject_unfunded7", h);

        address notMaintainer = address(0x999);
        vm.prank(notMaintainer);
        vm.expectRevert();
        hyperlogueCreator.rejectHyperlogue("reject_unfunded7");
    }

    // =========================================================================
    // Refund Tests - Unfunded (Should Revert)
    // =========================================================================

    function test_RevertWhen_refundUnfundedHyperlogue() public {
        Hyperlogue memory h = getDefaultUnfundedHyperlogue();
        h.minimumParticipants = 3;
        createUnfundedHyperlogue("refund_unfunded1", h);

        // Warp past submission end time
        vm.warp(h.submissionEndTime + 1);

        // Unfunded hyperlogues cannot be refunded
        vm.expectRevert(IncorrectHyperlogueType.selector);
        hyperlogueCreator.refundHyperlogue("refund_unfunded1", 0, 10, true);
    }
}
