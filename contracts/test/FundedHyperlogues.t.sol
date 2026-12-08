// SPDX-License-Identifier: AGPL-3.0-only
pragma solidity 0.8.26;

import "forge-std/Test.sol";
import "../src/HyperlogueCreator.sol";
import {TestToken} from "../src/TestToken.sol";
import {ERC1967Proxy} from "@openzeppelin/contracts/proxy/ERC1967/ERC1967Proxy.sol";
import {SafeERC20WithTaxCheck} from "../src/libraries/SafeERC20WithTaxCheck.sol";
import {IERC20Errors} from "@openzeppelin/contracts/interfaces/draft-IERC6093.sol";

/**
 * @title FundedHyperloguesTest
 * @notice This test suite covers FUNDED Hyperlogues specifically.
 *         Tests creation, validation, edge cases, and security for funded hyperlogues.
 */
contract FundedHyperloguesTest is Test {
    // -------------------------------------------------------------------------
    // Constants and addresses (adjust as needed)
    // -------------------------------------------------------------------------
    address constant USDC_MAINNET = 0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48;
    uint256 constant PERCENTAGE_BASE = 10_000;

    // -------------------------------------------------------------------------
    // Contracts
    // -------------------------------------------------------------------------
    HyperlogueCreator public hyperlogueCreator;
    TestToken public usdc; // We'll use USDC from the Ethereum mainnet

    // -------------------------------------------------------------------------
    // Test Addresses
    // -------------------------------------------------------------------------
    address public owner = address(1);
    address public creator = address(2);
    address public participant1 = address(3);
    address public participant2 = address(4);
    address public relayer = address(uint160(uint256(keccak256("Relayer"))));

    // -------------------------------------------------------------------------
    // Sample amounts
    // -------------------------------------------------------------------------
    uint256 public initialDeposit1 = 1000 * 1e6; // 1,000 USDC

    // -------------------------------------------------------------------------
    // Signer keys
    // -------------------------------------------------------------------------
    address public signer = address(0x0d29F1B4A99D865f91FaeC4eaa46503970F21951);
    bytes32 public signerPrivateKey = 0x4c0883a69102937d6231471b5dbb6204fe512961708279bad8e7a866d14db74e;

    // -------------------------------------------------------------------------
    // Setup and Proxy Deployment
    // -------------------------------------------------------------------------
    function setUp() public {
        // Deploy the implementation contract
        HyperlogueCreator implementation = new HyperlogueCreator();

        // Give some ETH to owner and creator for gas subsidies
        vm.deal(owner, 1 ether);
        vm.deal(creator, 1 ether);

        // Deploy a proxy pointing to the implementation contract,
        // and run its initialize method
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

        // Treat the proxy as HyperlogueCreator
        hyperlogueCreator = HyperlogueCreator(address(proxy));

        // Set result post relayer
        vm.prank(owner);
        hyperlogueCreator.setResultPostRelayer(relayer);

        // Deploy test token - mints to test contract (address(this))
        usdc = new TestToken("USDC", "USDC", 2_000_000 * 1e18);

        // Transfer tokens from test contract to creator
        usdc.transfer(creator, 1_000_000 * 1e6);

        // Creator approves the Hyperlogue contract to spend USDC
        vm.prank(creator);
        usdc.approve(address(hyperlogueCreator), 1_000_000 * 1e6);

        // Setup default participants with ETH and USDC (transfer from test contract)
        setupParticipant(participant1, 500_000 * 1e6);
        setupParticipant(participant2, 500_000 * 1e6);
    }

    // -------------------------------------------------------------------------
    // Helper: Sign and Create a Basic Hyperlogue
    // -------------------------------------------------------------------------
    function createHyperlogue(string memory id, Hyperlogue memory hyperlogue) internal returns (Hyperlogue memory) {
        bytes memory signature;
        uint256 tokensToSend;
        uint256 deadline = block.timestamp + 1000;

        {
            bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest(id, hyperlogue, deadline);
            (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
            signature = abi.encodePacked(r, s, v);
        }

        {
            // tokensToSend must be (payoutAmount + contributionFee).
            // The contributionFee is computed at run-time inside the contract,
            // based on the contract's contributionFeePercentage (which we set to 50).
            (uint32 fundedFeePercentage,) = hyperlogueCreator.getContributionFeePercentage();
            uint256 expectedFee = (hyperlogue.payoutAmount * fundedFeePercentage) / PERCENTAGE_BASE;
            tokensToSend = hyperlogue.payoutAmount + expectedFee;
        }

        (uint96 gasFee,,) = hyperlogueCreator.getInitiatorPlatformFee();
        vm.prank(creator);
        hyperlogueCreator.createHyperlogue{value: gasFee}(id, signature, tokensToSend, deadline, hyperlogue);
        return hyperlogue;
    }

    // -------------------------------------------------------------------------
    // Helper: Setup Participant
    // -------------------------------------------------------------------------
    function setupParticipant(address participant, uint256 usdcAmount) internal {
        vm.deal(participant, 1 ether);
        // Transfer from test contract (which has the tokens)
        usdc.transfer(participant, usdcAmount);
        vm.prank(participant);
        usdc.approve(address(hyperlogueCreator), usdcAmount);
    }

    // -------------------------------------------------------------------------
    // Helper: Join Hyperlogue
    // -------------------------------------------------------------------------
    function joinHyperlogueFrom(address participant, string memory hlId, uint256 tokensToSend) internal {
        uint256 deadline = block.timestamp + 1000;
        bytes32 joinDigest = hyperlogueCreator.getJoinHyperlogueDigest(hlId, participant, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), joinDigest);
        bytes memory joinSignature = abi.encodePacked(r, s, v);

        (uint96 gasFee,) = hyperlogueCreator.getParticipantPlatformFee();
        vm.prank(participant);
        hyperlogueCreator.joinHyperlogue{value: gasFee}(hlId, tokensToSend, joinSignature, deadline);
    }

    function getDefaultHyperlogue0() internal view returns (Hyperlogue memory) {
        Hyperlogue memory hyperlogue = Hyperlogue({
            hyperlogueType: HyperlogueType.Funded,
            creator: creator,
            payoutToken: address(usdc),
            payoutAmount: initialDeposit1, // 1,000 USDC
            submissionStartTime: uint48(block.timestamp + 100),
            submissionEndTime: uint48(block.timestamp + 1000),
            maxReleaseTimeByAgent: uint48(block.timestamp + 2000),
            participantFee: 100 * 1e6, // 100 USDC
            minimumParticipants: 1,
            agencyFeePercentage: 0,
            agencyFee: 0,
            contributionFee: 0,
            contributionFeePercentage: 0, // Will be overwritten by stored cache
            contributionFeesClaimed: false, // Should be forced to false
            agencyFeesClaimed: false, // Should be forced to false
            maxParticipants: 100, // Default max participants for funded
            participantToken: address(0),
            rewardClaimDate: uint48(0)
        });

        return hyperlogue;
    }

    // -------------------------------------------------------------------------
    //  Positive Tests
    // -------------------------------------------------------------------------

    function test_CreateHyperlogueSuccess() public {
        Hyperlogue memory hyperlogue = getDefaultHyperlogue0();

        // Calculate expected values before creation
        (uint32 fundedFeePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 expectedContributionFee = (hyperlogue.payoutAmount * fundedFeePercentage) / PERCENTAGE_BASE;
        uint256 tokensToSend = hyperlogue.payoutAmount + expectedContributionFee;

        // Record initial balance
        uint256 creatorBalanceBefore = usdc.balanceOf(creator);
        uint256 contractBalanceBefore = usdc.balanceOf(address(hyperlogueCreator));
        uint256 contractEthBefore = address(hyperlogueCreator).balance;

        Hyperlogue memory expectedEmittedHyperlogue = Hyperlogue({
            hyperlogueType: hyperlogue.hyperlogueType,
            creator: hyperlogue.creator,
            payoutToken: hyperlogue.payoutToken,
            payoutAmount: hyperlogue.payoutAmount,
            submissionStartTime: hyperlogue.submissionStartTime,
            submissionEndTime: hyperlogue.submissionEndTime,
            maxReleaseTimeByAgent: hyperlogue.maxReleaseTimeByAgent,
            participantFee: hyperlogue.participantFee,
            minimumParticipants: hyperlogue.minimumParticipants,
            agencyFeePercentage: hyperlogue.agencyFeePercentage,
            agencyFee: hyperlogue.agencyFee,
            contributionFee: expectedContributionFee,
            contributionFeePercentage: fundedFeePercentage,
            contributionFeesClaimed: false,
            agencyFeesClaimed: false,
            maxParticipants: hyperlogue.maxParticipants,
            participantToken: address(0),
            rewardClaimDate: uint48(0)
        });

        // Expect the HyperlogueCreated event to be emitted with the modified struct
        vm.expectEmit(true, true, true, true, address(hyperlogueCreator));
        emit HyperlogueCreated("hyperlogue", expectedEmittedHyperlogue);

        // Create the hyperlogue
        hyperlogue = createHyperlogue("hyperlogue", hyperlogue);

        // Retrieve the stored hyperlogue
        Hyperlogue memory stored = hyperlogueCreator.getHyperlogue("hyperlogue");

        // Assert basic fields are stored correctly
        assertEq(stored.creator, creator, "Creator address mismatch");
        assertEq(uint8(stored.hyperlogueType), uint8(HyperlogueType.Funded), "Hyperlogue type mismatch");
        assertEq(stored.payoutToken, hyperlogue.payoutToken, "Payout token mismatch");
        assertEq(stored.payoutAmount, hyperlogue.payoutAmount, "Payout amount mismatch");

        // Assert timing fields
        assertEq(stored.submissionStartTime, hyperlogue.submissionStartTime, "Submission start time mismatch");
        assertEq(stored.submissionEndTime, hyperlogue.submissionEndTime, "Submission end time mismatch");

        // Assert maxReleaseTimeByAgent was set correctly (should remain as provided since it's not 0)
        assertEq(stored.maxReleaseTimeByAgent, hyperlogue.maxReleaseTimeByAgent, "Max release time mismatch");

        // Assert participant and agency fee fields
        assertEq(stored.participantFee, hyperlogue.participantFee, "Participant fee mismatch");
        assertEq(stored.minimumParticipants, hyperlogue.minimumParticipants, "Minimum participants mismatch");
        assertEq(stored.agencyFee, hyperlogue.agencyFee, "Agency fee mismatch");
        assertEq(stored.agencyFeePercentage, hyperlogue.agencyFeePercentage, "Agency fee percentage mismatch");

        // Assert contribution fee was calculated and stored correctly
        assertEq(stored.contributionFee, expectedContributionFee, "Contribution fee mismatch");
        (uint32 storedFundedFeePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        assertEq(
            stored.contributionFeePercentage,
            storedFundedFeePercentage,
            "Contribution fee percentage should be set from storage"
        );

        // Assert fee claim flags are false (as enforced by the contract)
        assertFalse(stored.contributionFeesClaimed, "Contribution fees claimed should be false");
        assertFalse(stored.agencyFeesClaimed, "Agency fees claimed should be false");

        // Assert token transfers occurred correctly
        uint256 creatorBalanceAfter = usdc.balanceOf(creator);
        uint256 contractBalanceAfter = usdc.balanceOf(address(hyperlogueCreator));
        uint256 contractEthAfter = address(hyperlogueCreator).balance;

        assertEq(
            creatorBalanceBefore - creatorBalanceAfter,
            tokensToSend,
            "Creator should have sent payout + contribution fee"
        );
        assertEq(
            contractBalanceAfter - contractBalanceBefore,
            tokensToSend,
            "Contract should have received payout + contribution fee"
        );

        assertEq(
            hyperlogueCreator.getHyperlogueAmountPaid("hyperlogue", creator),
            tokensToSend,
            "Amount sent should be recorded correctly"
        );

        (uint96 expectedEthFee,,) = hyperlogueCreator.getInitiatorPlatformFee();
        assertEq(
            contractEthAfter - contractEthBefore, expectedEthFee, "Contract should receive the correct platform fee"
        );
    }

    // =========================================================================
    // Negative tests - Input Validation
    // =========================================================================

    function test_RevertWhen_ContributionFeePercentageNotZero() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        h.contributionFeePercentage = 100; // Should be 0 on input

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test1", h, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 tokensToSend = h.payoutAmount + (h.payoutAmount * feePercentage) / PERCENTAGE_BASE;

        (uint96 gasFee,,) = hyperlogueCreator.getInitiatorPlatformFee();
        vm.prank(creator);
        vm.expectRevert(CreateHyperlogue_ContributionFeePercentageMustBeZeroSoItCanBeInitialized.selector);
        hyperlogueCreator.createHyperlogue{value: gasFee}("test1", signature, tokensToSend, deadline, h);
    }

    function test_RevertWhen_ContributionFeeNotZero() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        h.contributionFee = 100 * 1e6; // Should be 0 on input

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test2", h, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 tokensToSend = h.payoutAmount + (h.payoutAmount * feePercentage) / PERCENTAGE_BASE;

        (uint96 gasFee,,) = hyperlogueCreator.getInitiatorPlatformFee();
        vm.prank(creator);
        vm.expectRevert(CreateHyperlogue_ContributionFeeMustBeZero.selector);
        hyperlogueCreator.createHyperlogue{value: gasFee}("test2", signature, tokensToSend, deadline, h);
    }

    function test_RevertWhen_AgencyFeesClaimedIsTrue() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        h.agencyFeesClaimed = true; // Should be false on input

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test3", h, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 tokensToSend = h.payoutAmount + (h.payoutAmount * feePercentage) / PERCENTAGE_BASE;

        (uint96 gasFee,,) = hyperlogueCreator.getInitiatorPlatformFee();
        vm.prank(creator);
        vm.expectRevert(CreateHyperlogue_AgencyFeesClaimedMustBeFalse.selector);
        hyperlogueCreator.createHyperlogue{value: gasFee}("test3", signature, tokensToSend, deadline, h);
    }

    function test_RevertWhen_ContributionFeesClaimedIsTrue() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        h.contributionFeesClaimed = true; // Should be false on input

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test4", h, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 tokensToSend = h.payoutAmount + (h.payoutAmount * feePercentage) / PERCENTAGE_BASE;

        (uint96 gasFee,,) = hyperlogueCreator.getInitiatorPlatformFee();
        vm.prank(creator);
        vm.expectRevert(CreateHyperlogue_ContributionFeesClaimedMustBeFalse.selector);
        hyperlogueCreator.createHyperlogue{value: gasFee}("test4", signature, tokensToSend, deadline, h);
    }

    function test_RevertWhen_AgencyFeeNotZero() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        h.agencyFee = 9999999; // Should be zero on input

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test_agencyfee", h, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 tokensToSend = h.payoutAmount + (h.payoutAmount * feePercentage) / PERCENTAGE_BASE;

        (uint96 gasFee,,) = hyperlogueCreator.getInitiatorPlatformFee();
        vm.prank(creator);
        vm.expectRevert(CreateHyperlogue_AgencyFeeMustBeZero.selector);
        hyperlogueCreator.createHyperlogue{value: gasFee}("test_agencyfee", signature, tokensToSend, deadline, h);
    }

    function test_RevertWhen_CreatorIsZeroAddress() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        h.creator = address(0); // Invalid creator

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test5", h, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 tokensToSend = h.payoutAmount + (h.payoutAmount * feePercentage) / PERCENTAGE_BASE;

        (uint96 gasFee,,) = hyperlogueCreator.getInitiatorPlatformFee();
        vm.prank(creator);
        vm.expectRevert(HyperlogueCannotHaveZeroCreator.selector);
        hyperlogueCreator.createHyperlogue{value: gasFee}("test5", signature, tokensToSend, deadline, h);
    }

    function test_RevertWhen_PayoutTokenIsZeroAddress() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        h.payoutToken = address(0); // Invalid for funded hyperlogues

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test6", h, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        (uint96 gasFee,,) = hyperlogueCreator.getInitiatorPlatformFee();
        vm.prank(creator);
        vm.expectRevert(PayoutTokenCannotBeZero.selector);
        hyperlogueCreator.createHyperlogue{value: gasFee}("test6", signature, 0, deadline, h);
    }

    function test_RevertWhen_MinimumParticipantsIsZero() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        h.minimumParticipants = 0; // Critical for refund functionality

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test7", h, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 tokensToSend = h.payoutAmount + (h.payoutAmount * feePercentage) / PERCENTAGE_BASE;

        (uint96 gasFee,,) = hyperlogueCreator.getInitiatorPlatformFee();
        vm.prank(creator);
        vm.expectRevert(MinParticipantsCannotBeZero.selector);
        hyperlogueCreator.createHyperlogue{value: gasFee}("test7", signature, tokensToSend, deadline, h);
    }

    function test_RevertWhen_MinimumParticipantsExceedsMaxParticipants() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        h.minimumParticipants = 50;
        h.maxParticipants = 20; // Min > Max - invalid configuration

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test7b", h, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 tokensToSend = h.payoutAmount + (h.payoutAmount * feePercentage) / PERCENTAGE_BASE;

        (uint96 gasFee,,) = hyperlogueCreator.getInitiatorPlatformFee();
        vm.prank(creator);
        vm.expectRevert(MinimumParticipantsExceedsMaxParticipants.selector);
        hyperlogueCreator.createHyperlogue{value: gasFee}("test7b", signature, tokensToSend, deadline, h);
    }

    function test_RevertWhen_FundedHyperlogueIsActuallyUnfunded() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        h.participantFee = 0;
        h.payoutAmount = 0; // Both are zero - not a funded hyperlogue

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test7a", h, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        (uint96 gasFee,,) = hyperlogueCreator.getInitiatorPlatformFee();
        vm.prank(creator);
        vm.expectRevert(IncorrectHyperlogueType.selector);
        hyperlogueCreator.createHyperlogue{value: gasFee}("test7a", signature, 0, deadline, h);
    }

    // =========================================================================
    // Negative tests - Timing Validation
    // =========================================================================

    function test_RevertWhen_SubmissionStartTimeInPast() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        h.submissionStartTime = uint48(block.timestamp - 1); // In the past

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test8", h, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 tokensToSend = h.payoutAmount + (h.payoutAmount * feePercentage) / PERCENTAGE_BASE;

        (uint96 gasFee,,) = hyperlogueCreator.getInitiatorPlatformFee();
        vm.prank(creator);
        vm.expectRevert(StartTimeCannotBeInPast.selector);
        hyperlogueCreator.createHyperlogue{value: gasFee}("test8", signature, tokensToSend, deadline, h);
    }

    function test_RevertWhen_SubmissionStartTimeLessThanMinOffset() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        h.submissionStartTime = uint48(block.timestamp + 99); // In the past

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test8", h, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 tokensToSend = h.payoutAmount + (h.payoutAmount * feePercentage) / PERCENTAGE_BASE;

        (uint96 gasFee,,) = hyperlogueCreator.getInitiatorPlatformFee();
        vm.prank(creator);
        vm.expectRevert(StartTimeCannotBeInPast.selector);
        hyperlogueCreator.createHyperlogue{value: gasFee}("test8", signature, tokensToSend, deadline, h);
    }

    function test_RevertWhen_SubmissionEndTimeBeforeStartTime() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        h.submissionStartTime = uint48(block.timestamp + 1000);
        h.submissionEndTime = uint48(block.timestamp + 500); // Before start

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test9", h, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 tokensToSend = h.payoutAmount + (h.payoutAmount * feePercentage) / PERCENTAGE_BASE;

        (uint96 gasFee,,) = hyperlogueCreator.getInitiatorPlatformFee();
        vm.prank(creator);
        vm.expectRevert(EndTimeCannotBeBeforeStartTime.selector);
        hyperlogueCreator.createHyperlogue{value: gasFee}("test9", signature, tokensToSend, deadline, h);
    }

    function test_RevertWhen_MaxReleaseTimeBeforeEndTime() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        h.submissionStartTime = uint48(block.timestamp + 100);
        h.submissionEndTime = uint48(block.timestamp + 1000);
        h.maxReleaseTimeByAgent = uint48(block.timestamp + 500); // Before end time

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test11", h, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 tokensToSend = h.payoutAmount + (h.payoutAmount * feePercentage) / PERCENTAGE_BASE;

        (uint96 gasFee,,) = hyperlogueCreator.getInitiatorPlatformFee();
        vm.prank(creator);
        vm.expectRevert(ReleaseTimeCannotBeforeEndTime.selector);
        hyperlogueCreator.createHyperlogue{value: gasFee}("test11", signature, tokensToSend, deadline, h);
    }

    function test_RevertWhen_MaxReleaseTimeTooFarInFuture() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        h.submissionStartTime = uint48(block.timestamp + 100);
        h.submissionEndTime = uint48(block.timestamp + 1000);
        // Set maxReleaseTimeByAgent > submissionEndTime + 1 week (MAX_POST_RESULTS_GRACE_OFFSET)
        h.maxReleaseTimeByAgent = uint48(block.timestamp + 1000 + 1 weeks + 1);

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test12", h, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 tokensToSend = h.payoutAmount + (h.payoutAmount * feePercentage) / PERCENTAGE_BASE;

        (uint96 gasFee,,) = hyperlogueCreator.getInitiatorPlatformFee();
        vm.prank(creator);
        vm.expectRevert(ReleaseTimeCannotAfterMaxOffsetAfterSubmissionEndTime.selector);
        hyperlogueCreator.createHyperlogue{value: gasFee}("test12", signature, tokensToSend, deadline, h);
    }

    // =========================================================================
    // Negative tests - Signature Validation
    // =========================================================================

    function test_RevertWhen_InvalidSignature() public {
        Hyperlogue memory h = getDefaultHyperlogue0();

        // Create invalid signature (all zeros)
        bytes memory invalidSignature = new bytes(65);

        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 tokensToSend = h.payoutAmount + (h.payoutAmount * feePercentage) / PERCENTAGE_BASE;

        (uint96 gasFee,,) = hyperlogueCreator.getInitiatorPlatformFee();
        uint256 deadline = block.timestamp + 1000;
        vm.prank(creator);
        vm.expectRevert(InvalidCreateSignature.selector);
        hyperlogueCreator.createHyperlogue{value: gasFee}("test13", invalidSignature, tokensToSend, deadline, h);
    }

    function test_RevertWhen_SignatureFromWrongSigner() public {
        Hyperlogue memory h = getDefaultHyperlogue0();

        bytes memory wrongSignature;
        uint256 tokensToSend;
        uint256 deadline;
        uint96 gasFee;
        {
            // Sign with a different private key (not the authorized signer)
            uint256 wrongPrivateKey = 0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef;
            deadline = block.timestamp + 1000;
            bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test14", h, deadline);
            (uint8 v, bytes32 r, bytes32 s) = vm.sign(wrongPrivateKey, digest);
            wrongSignature = abi.encodePacked(r, s, v);

            (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
            tokensToSend = h.payoutAmount + (h.payoutAmount * feePercentage) / PERCENTAGE_BASE;

            (gasFee,,) = hyperlogueCreator.getInitiatorPlatformFee();
        }

        vm.prank(creator);
        vm.expectRevert(InvalidCreateSignature.selector);
        hyperlogueCreator.createHyperlogue{value: gasFee}("test14", wrongSignature, tokensToSend, deadline, h);
    }

    function test_RevertWhen_SignatureMismatchesData() public {
        Hyperlogue memory h1 = getDefaultHyperlogue0();
        Hyperlogue memory h2 = getDefaultHyperlogue0();
        h2.payoutAmount = 2000 * 1e6; // Different data

        // Sign for h1 but try to create h2
        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test15", h1, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 tokensToSend = h2.payoutAmount + (h2.payoutAmount * feePercentage) / PERCENTAGE_BASE;

        (uint96 gasFee,,) = hyperlogueCreator.getInitiatorPlatformFee();
        vm.prank(creator);
        vm.expectRevert(InvalidCreateSignature.selector);
        hyperlogueCreator.createHyperlogue{value: gasFee}("test15", signature, tokensToSend, deadline, h2);
    }

    function test_RevertWhen_DeadlineInPast() public {
        Hyperlogue memory h = getDefaultHyperlogue0();

        // Set deadline in the past
        uint256 deadline = block.timestamp - 1;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test_deadline", h, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 tokensToSend = h.payoutAmount + (h.payoutAmount * feePercentage) / PERCENTAGE_BASE;

        (uint96 gasFee,,) = hyperlogueCreator.getInitiatorPlatformFee();
        vm.prank(creator);
        vm.expectRevert(DeadlineInPast.selector);
        hyperlogueCreator.createHyperlogue{value: gasFee}("test_deadline", signature, tokensToSend, deadline, h);
    }

    // =========================================================================
    // Negative tests - Duplicate & Existence
    // =========================================================================

    function test_RevertWhen_HyperlogueIdAlreadyExists() public {
        Hyperlogue memory h = getDefaultHyperlogue0();

        // Create first hyperlogue
        createHyperlogue("duplicate", h);

        // Try to create another with same ID
        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("duplicate", h, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 tokensToSend = h.payoutAmount + (h.payoutAmount * feePercentage) / PERCENTAGE_BASE;

        (uint96 gasFee,,) = hyperlogueCreator.getInitiatorPlatformFee();
        vm.prank(creator);
        vm.expectRevert(HyperlogueAlreadyExists.selector);
        hyperlogueCreator.createHyperlogue{value: gasFee}("duplicate", signature, tokensToSend, deadline, h);
    }

    // =========================================================================
    // Negative tests - Fee Validation
    // =========================================================================

    function test_RevertWhen_AgencyFeeExceedsThreshold() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        h.agencyFeePercentage = 1001; // Above threshold of 1000 (10%)

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test16", h, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 tokensToSend = h.payoutAmount + (h.payoutAmount * feePercentage) / PERCENTAGE_BASE;

        (uint96 gasFee,,) = hyperlogueCreator.getInitiatorPlatformFee();
        vm.prank(creator);
        vm.expectRevert(AgencyFeeExceedsThreshold.selector);
        hyperlogueCreator.createHyperlogue{value: gasFee}("test16", signature, tokensToSend, deadline, h);
    }

    function test_RevertWhen_AgencyFeeExistsButNoParticipantFee() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        h.participantFee = 0;
        h.agencyFeePercentage = 100; // Non-zero agency fee but no participant fee

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test17", h, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 tokensToSend = h.payoutAmount + (h.payoutAmount * feePercentage) / PERCENTAGE_BASE;

        (uint96 gasFee,,) = hyperlogueCreator.getInitiatorPlatformFee();
        vm.prank(creator);
        vm.expectRevert(AgencyFeeExistWhileNoParticipantFee.selector);
        hyperlogueCreator.createHyperlogue{value: gasFee}("test17", signature, tokensToSend, deadline, h);
    }

    // =========================================================================
    // Negative Tests - Token Transfer Issues
    // =========================================================================

    function test_RevertWhen_InsufficientTokensSent() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        h.payoutAmount = 2000 * 1e6;

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test18", h, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        // Send insufficient tokens (missing contribution fee)
        uint256 insufficientTokens = h.payoutAmount; // Missing contribution fee

        (uint96 gasFee,,) = hyperlogueCreator.getInitiatorPlatformFee();
        vm.prank(creator);
        vm.expectRevert(SafeERC20WithTaxCheck.SafeERC20WithTaxCheck_MinimumAmountNotMet.selector);
        hyperlogueCreator.createHyperlogue{value: gasFee}("test18", signature, insufficientTokens, deadline, h);
    }

    function test_RevertWhen_InsufficientAllowance() public {
        Hyperlogue memory h = getDefaultHyperlogue0();

        // Create a new creator with no allowance
        address newCreator = address(0x999);
        h.creator = newCreator;

        // Give them tokens but no allowance (transfer from test contract)
        usdc.transfer(newCreator, 1_000_000 * 1e6);
        vm.deal(newCreator, 1 ether);
        // Note: No approve() call

        uint256 tokensToSend;
        bytes memory signature;
        uint256 deadline;
        uint96 gasFee;
        {
            deadline = block.timestamp + 1000;
            bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test19", h, deadline);
            (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
            signature = abi.encodePacked(r, s, v);

            (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
            tokensToSend = h.payoutAmount + (h.payoutAmount * feePercentage) / PERCENTAGE_BASE;

            (gasFee,,) = hyperlogueCreator.getInitiatorPlatformFee();
        }

        vm.prank(newCreator);
        vm.expectRevert(
            abi.encodeWithSelector(
                IERC20Errors.ERC20InsufficientAllowance.selector, address(hyperlogueCreator), 0, tokensToSend
            )
        );
        hyperlogueCreator.createHyperlogue{value: gasFee}("test19", signature, tokensToSend, deadline, h);
    }

    function test_RevertWhen_InsufficientBalance() public {
        Hyperlogue memory h = getDefaultHyperlogue0();

        // Create a new creator with insufficient balance
        address poorCreator = address(0x888);
        h.creator = poorCreator;

        // Give them very little tokens (transfer from test contract)
        usdc.transfer(poorCreator, 100 * 1e6); // Only 100 USDC
        vm.deal(poorCreator, 1 ether);

        vm.prank(poorCreator);
        usdc.approve(address(hyperlogueCreator), type(uint256).max);

        bytes memory signature;
        uint256 tokensToSend;
        uint256 deadline;
        uint96 gasFee;
        {
            deadline = block.timestamp + 1000;
            bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test20", h, deadline);
            (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
            signature = abi.encodePacked(r, s, v);

            (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
            tokensToSend = h.payoutAmount + (h.payoutAmount * feePercentage) / PERCENTAGE_BASE;

            (gasFee,,) = hyperlogueCreator.getInitiatorPlatformFee();
        }

        vm.prank(poorCreator);
        vm.expectRevert(
            abi.encodeWithSelector(
                IERC20Errors.ERC20InsufficientBalance.selector,
                poorCreator,
                100 * 1e6, // Current balance
                tokensToSend // Needed amount
            )
        );
        hyperlogueCreator.createHyperlogue{value: gasFee}("test20", signature, tokensToSend, deadline, h);
    }

    function test_RevertWhen_InsufficientGasSubsidy() public {
        Hyperlogue memory h = getDefaultHyperlogue0();

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test21", h, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 tokensToSend = h.payoutAmount + (h.payoutAmount * feePercentage) / PERCENTAGE_BASE;

        (uint96 requiredGasFee,,) = hyperlogueCreator.getInitiatorPlatformFee();

        vm.prank(creator);
        vm.expectRevert(InsufficientGasSubsidy.selector);
        hyperlogueCreator.createHyperlogue{value: requiredGasFee - 1}("test21", signature, tokensToSend, deadline, h); // Send 1 wei less than required
    }

    function test_RevertWhen_NoGasSubsidySent() public {
        Hyperlogue memory h = getDefaultHyperlogue0();

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test22", h, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 tokensToSend = h.payoutAmount + (h.payoutAmount * feePercentage) / PERCENTAGE_BASE;

        (uint96 gasFee,,) = hyperlogueCreator.getInitiatorPlatformFee();
        vm.prank(creator);
        vm.expectRevert(InsufficientGasSubsidy.selector);
        hyperlogueCreator.createHyperlogue("test22", signature, tokensToSend, deadline, h); // No value sent
    }

    // =========================================================================
    // Oversending Tests - Verify Fix for Dust/Discrepancy Bug
    // =========================================================================

    /**
     * @notice Verifies that when a user oversends tokens, payoutAmount is correctly adjusted
     * @dev This test ensures the fix properly accounts for all received tokens
     */
    function test_CreateHyperlogue_OversendingCorrectlyAccounted() public {
        uint256 payoutAmt = 1000 * 1e6;
        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 expectedFee = (payoutAmt * feePercentage) / PERCENTAGE_BASE;
        uint256 minToTransfer = payoutAmt + expectedFee; // 1000 + 10 = 1010

        // User oversends by 50 tokens
        uint256 tokensToSend = minToTransfer + 50 * 1e6; // 1060 instead of 1010

        uint256 contractBalanceBefore = usdc.balanceOf(address(hyperlogueCreator));

        // Create Hyperlogue struct once to avoid stack too deep
        Hyperlogue memory h = Hyperlogue({
            hyperlogueType: HyperlogueType.Funded,
            creator: creator,
            payoutToken: address(usdc),
            payoutAmount: payoutAmt,
            submissionStartTime: uint48(block.timestamp + 100),
            submissionEndTime: uint48(block.timestamp + 1000),
            maxReleaseTimeByAgent: uint48(block.timestamp + 2000),
            participantFee: 100 * 1e6,
            minimumParticipants: 1,
            agencyFeePercentage: 0,
            agencyFee: 0,
            contributionFee: 0,
            contributionFeePercentage: 0,
            contributionFeesClaimed: false,
            agencyFeesClaimed: false,
            maxParticipants: 100,
            participantToken: address(0),
            rewardClaimDate: uint48(0)
        });

        vm.startPrank(creator);
        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("oversend_test", h, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);

        (uint96 gasFee,,) = hyperlogueCreator.getInitiatorPlatformFee();
        hyperlogueCreator.createHyperlogue{value: gasFee}(
            "oversend_test", abi.encodePacked(r, s, v), tokensToSend, deadline, h
        );
        vm.stopPrank();

        uint256 contractReceived = usdc.balanceOf(address(hyperlogueCreator)) - contractBalanceBefore;
        Hyperlogue memory stored = hyperlogueCreator.getHyperlogue("oversend_test");

        // Verify contract received all tokens
        assertEq(contractReceived, tokensToSend, "Contract should receive all sent tokens");

        // Calculate expected values based on actual transfer
        uint256 expectedContributionFee = (contractReceived * expectedFee) / minToTransfer;
        uint256 expectedPayoutAmount = contractReceived - expectedContributionFee;

        // ✅ FIX VERIFICATION: payoutAmount should now be adjusted based on actual transfer
        assertEq(stored.payoutAmount, expectedPayoutAmount, "payoutAmount should be adjusted for oversending");
        assertEq(
            stored.contributionFee, expectedContributionFee, "contributionFee should be calculated from actual transfer"
        );

        // Verify all tokens are accounted for (no dust)
        uint256 totalAccounted = stored.payoutAmount + stored.contributionFee;
        assertEq(totalAccounted, contractReceived, "All received tokens should be accounted for");
    }

    // =========================================================================
    // Join Hyperlogue Tests - Funded
    // =========================================================================

    function test_JoinFundedHyperlogue_Success() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        createHyperlogue("join_test1", h);

        uint256 participantFee = h.participantFee;
        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 minContributionFee = (participantFee * feePercentage) / PERCENTAGE_BASE;
        uint256 tokensToSend = participantFee + minContributionFee;

        vm.expectEmit(true, true, true, true, address(hyperlogueCreator));
        emit JoinedHyperlogue("join_test1", participant1, tokensToSend);

        vm.warp(h.submissionStartTime + 1);
        joinHyperlogueFrom(participant1, "join_test1", tokensToSend);

        address[] memory participants = hyperlogueCreator.getParticipants("join_test1");
        assertEq(participants.length, 1);
        assertEq(participants[0], participant1);
        assertEq(hyperlogueCreator.getHyperlogueAmountPaid("join_test1", participant1), tokensToSend);
    }

    function test_JoinFundedHyperlogue_WithAgencyFee() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        h.agencyFeePercentage = 500; // 5%
        createHyperlogue("join_test2", h);

        uint256 participantFee = h.participantFee;
        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 minContributionFee = (participantFee * feePercentage) / PERCENTAGE_BASE;
        uint256 tokensToSend = participantFee + minContributionFee;

        Hyperlogue memory beforeJoin = hyperlogueCreator.getHyperlogue("join_test2");

        vm.warp(h.submissionStartTime + 1);
        joinHyperlogueFrom(participant1, "join_test2", tokensToSend);

        Hyperlogue memory afterJoin = hyperlogueCreator.getHyperlogue("join_test2");

        // Verify exact fee calculations
        uint256 expectedAgencyFee = (participantFee * 500) / PERCENTAGE_BASE;
        uint256 expectedContributionFee = minContributionFee;
        uint256 expectedPayoutIncrease = participantFee - expectedAgencyFee;

        assertEq(afterJoin.agencyFee - beforeJoin.agencyFee, expectedAgencyFee, "Agency fee should be exactly 5%");
        assertEq(
            afterJoin.contributionFee - beforeJoin.contributionFee,
            expectedContributionFee,
            "Contribution fee should match"
        );
        assertEq(
            afterJoin.payoutAmount - beforeJoin.payoutAmount,
            expectedPayoutIncrease,
            "Payout should be participant fee minus agency fee"
        );
    }

    function test_RevertWhen_JoinNonexistentHyperlogue() public {
        uint256 deadline = block.timestamp + 1000;
        bytes32 joinDigest = hyperlogueCreator.getJoinHyperlogueDigest("nonexistent", participant1, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), joinDigest);
        bytes memory joinSignature = abi.encodePacked(r, s, v);

        vm.prank(participant1);
        vm.expectRevert(HyperlogueNotExists.selector);
        hyperlogueCreator.joinHyperlogue{value: 0.0001 ether}("nonexistent", 100 * 1e6, joinSignature, deadline);
    }

    function test_RevertWhen_JoinWithInvalidSignature() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        createHyperlogue("join_test3", h);

        bytes memory invalidSignature = new bytes(65);
        uint256 deadline = block.timestamp + 1000;

        vm.warp(h.submissionStartTime + 1);
        vm.prank(participant1);
        vm.expectRevert(InvalidJoinSignature.selector);
        hyperlogueCreator.joinHyperlogue{value: 0.0001 ether}("join_test3", 100 * 1e6, invalidSignature, deadline);
    }

    function test_RevertWhen_JoinWithExpiredSignature() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        createHyperlogue("join_test4", h);

        uint256 deadline = block.timestamp + 100;
        bytes32 joinDigest = hyperlogueCreator.getJoinHyperlogueDigest("join_test4", participant1, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), joinDigest);
        bytes memory joinSignature = abi.encodePacked(r, s, v);

        vm.warp(deadline + 1);
        vm.prank(participant1);
        vm.expectRevert(DeadlineInPast.selector);
        hyperlogueCreator.joinHyperlogue{value: 0.0001 ether}("join_test4", 100 * 1e6, joinSignature, deadline);
    }

    function test_RevertWhen_JoinTwice() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        createHyperlogue("join_test5", h);

        uint256 participantFee = h.participantFee;
        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 minContributionFee = (participantFee * feePercentage) / PERCENTAGE_BASE;
        uint256 tokensToSend = participantFee + minContributionFee;

        vm.warp(h.submissionStartTime + 1);
        joinHyperlogueFrom(participant1, "join_test5", tokensToSend);

        uint256 deadline = block.timestamp + 1000;
        bytes32 joinDigest = hyperlogueCreator.getJoinHyperlogueDigest("join_test5", participant1, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), joinDigest);
        bytes memory joinSignature = abi.encodePacked(r, s, v);

        vm.prank(participant1);
        vm.expectRevert(AlreadyJoined.selector);
        hyperlogueCreator.joinHyperlogue{value: 0.0001 ether}("join_test5", tokensToSend, joinSignature, deadline);
    }

    function test_RevertWhen_JoinAfterSubmissionEndTime() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        createHyperlogue("join_test6", h);

        uint256 deadline = block.timestamp + 10000;
        bytes32 joinDigest = hyperlogueCreator.getJoinHyperlogueDigest("join_test6", participant1, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), joinDigest);
        bytes memory joinSignature = abi.encodePacked(r, s, v);

        vm.warp(h.submissionEndTime + 1);
        vm.prank(participant1);
        vm.expectRevert(CannotJoinAfterSubmissionEndTime.selector);
        hyperlogueCreator.joinHyperlogue{value: 0.0001 ether}("join_test6", 100 * 1e6, joinSignature, deadline);
    }

    function test_RevertWhen_JoinWithMaxParticipantsReached() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        h.maxParticipants = 13; // Just above minimum (12)
        createHyperlogue("join_test7", h);

        uint256 participantFee = h.participantFee;
        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 minContributionFee = (participantFee * feePercentage) / PERCENTAGE_BASE;
        uint256 tokensToSend = participantFee + minContributionFee;
        uint256 deadline = block.timestamp + 1000;

        vm.warp(h.submissionStartTime + 1);

        // Fill all 13 slots
        for (uint256 i = 0; i < 13; i++) {
            address participant = address(uint160(0x500 + i));
            setupParticipant(participant, 200 * 1e6);

            bytes32 joinDigest = hyperlogueCreator.getJoinHyperlogueDigest("join_test7", participant, deadline);
            (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), joinDigest);
            vm.prank(participant);
            hyperlogueCreator.joinHyperlogue{value: 0.0001 ether}(
                "join_test7", tokensToSend, abi.encodePacked(r, s, v), deadline
            );
        }

        // Try to join when full - should fail
        address extraParticipant = address(0x600);
        setupParticipant(extraParticipant, 200 * 1e6);
        bytes32 joinDigest = hyperlogueCreator.getJoinHyperlogueDigest("join_test7", extraParticipant, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), joinDigest);

        vm.prank(extraParticipant);
        vm.expectRevert(MaxParticipantsReachedForHyperlogue.selector);
        hyperlogueCreator.joinHyperlogue{value: 0.0001 ether}(
            "join_test7", tokensToSend, abi.encodePacked(r, s, v), deadline
        );
    }

    function test_RevertWhen_JoinWithInsufficientGasSubsidy() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        createHyperlogue("join_test8", h);

        uint256 participantFee = h.participantFee;
        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 minContributionFee = (participantFee * feePercentage) / PERCENTAGE_BASE;
        uint256 tokensToSend = participantFee + minContributionFee;

        uint256 deadline = block.timestamp + 1000;
        bytes32 joinDigest = hyperlogueCreator.getJoinHyperlogueDigest("join_test8", participant1, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), joinDigest);
        bytes memory joinSignature = abi.encodePacked(r, s, v);

        vm.warp(h.submissionStartTime + 1);
        vm.prank(participant1);
        vm.expectRevert(InsufficientGasSubsidy.selector);
        hyperlogueCreator.joinHyperlogue{value: 5}("join_test8", tokensToSend, joinSignature, deadline);
    }

    function test_RevertWhen_CreatorTriesToJoinOwnHyperlogue() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        createHyperlogue("join_test9", h);

        uint256 participantFee = h.participantFee;
        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 minContributionFee = (participantFee * feePercentage) / PERCENTAGE_BASE;
        uint256 tokensToSend = participantFee + minContributionFee;

        uint256 deadline = block.timestamp + 1000;
        bytes32 joinDigest = hyperlogueCreator.getJoinHyperlogueDigest("join_test9", creator, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), joinDigest);
        bytes memory joinSignature = abi.encodePacked(r, s, v);

        vm.warp(h.submissionStartTime + 1);
        vm.prank(creator);
        vm.expectRevert(CreatorCannotJoinHyperlogue.selector);
        hyperlogueCreator.joinHyperlogue{value: 0.0001 ether}("join_test9", tokensToSend, joinSignature, deadline);
    }

    // =========================================================================
    // Edge Cases
    // =========================================================================

    function test_WithMaxReleaseTimeByAgentZero_ShouldUseDefault() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        h.maxReleaseTimeByAgent = 0; // Should trigger default behavior

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test23", h, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 tokensToSend = h.payoutAmount + (h.payoutAmount * feePercentage) / PERCENTAGE_BASE;

        (uint96 gasFee,,) = hyperlogueCreator.getInitiatorPlatformFee();
        vm.prank(creator);
        hyperlogueCreator.createHyperlogue{value: gasFee}("test23", signature, tokensToSend, deadline, h);

        Hyperlogue memory stored = hyperlogueCreator.getHyperlogue("test23");

        // Should be set to submissionEndTime + MIN_POST_RESULTS_GRACE_OFFSET (1 day)
        uint48 expectedMaxReleaseTime = h.submissionEndTime + 1 days;
        assertEq(stored.maxReleaseTimeByAgent, expectedMaxReleaseTime, "Max release time should use default");
    }

    function test_WithMaxReleaseTimeByAgentAtMinimum() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        h.submissionStartTime = uint48(block.timestamp + 100);
        h.submissionEndTime = uint48(block.timestamp + 1000);
        h.maxReleaseTimeByAgent = uint48(block.timestamp + 1000); // Equal to end time

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test24", h, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 tokensToSend = h.payoutAmount + (h.payoutAmount * feePercentage) / PERCENTAGE_BASE;

        (uint96 gasFee,,) = hyperlogueCreator.getInitiatorPlatformFee();
        vm.prank(creator);
        hyperlogueCreator.createHyperlogue{value: gasFee}("test24", signature, tokensToSend, deadline, h);

        Hyperlogue memory stored = hyperlogueCreator.getHyperlogue("test24");
        assertEq(stored.maxReleaseTimeByAgent, h.maxReleaseTimeByAgent, "Max release time should be at minimum");
    }

    function test_WithMaxReleaseTimeByAgentAtMaximum() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        h.submissionStartTime = uint48(block.timestamp + 100);
        h.submissionEndTime = uint48(block.timestamp + 1000);
        // Set to exactly submissionEndTime + 1 week (MAX_POST_RESULTS_GRACE_OFFSET)
        h.maxReleaseTimeByAgent = uint48(block.timestamp + 1000 + 1 weeks);

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test25", h, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 tokensToSend = h.payoutAmount + (h.payoutAmount * feePercentage) / PERCENTAGE_BASE;

        (uint96 gasFee,,) = hyperlogueCreator.getInitiatorPlatformFee();
        vm.prank(creator);
        hyperlogueCreator.createHyperlogue{value: gasFee}("test25", signature, tokensToSend, deadline, h);

        Hyperlogue memory stored = hyperlogueCreator.getHyperlogue("test25");
        assertEq(stored.maxReleaseTimeByAgent, h.maxReleaseTimeByAgent, "Max release time should be at maximum");
    }

    function test_WithMinimumPayoutAmount() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        h.payoutAmount = 1; // Minimum possible

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test26", h, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 tokensToSend = h.payoutAmount + (h.payoutAmount * feePercentage) / PERCENTAGE_BASE;

        (uint96 gasFee,,) = hyperlogueCreator.getInitiatorPlatformFee();
        vm.prank(creator);
        hyperlogueCreator.createHyperlogue{value: gasFee}("test26", signature, tokensToSend, deadline, h);

        Hyperlogue memory stored = hyperlogueCreator.getHyperlogue("test26");
        assertEq(stored.payoutAmount, 1, "Should handle minimum payout amount");
    }

    function test_WithAgencyFeeAtThreshold() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        h.agencyFeePercentage = 1000; // Exactly at threshold (10%)

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test27", h, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 tokensToSend = h.payoutAmount + (h.payoutAmount * feePercentage) / PERCENTAGE_BASE;

        (uint96 gasFee,,) = hyperlogueCreator.getInitiatorPlatformFee();
        vm.prank(creator);
        hyperlogueCreator.createHyperlogue{value: gasFee}("test27", signature, tokensToSend, deadline, h);

        Hyperlogue memory stored = hyperlogueCreator.getHyperlogue("test27");
        assertEq(stored.agencyFeePercentage, 1000, "Should accept agency fee at threshold");
    }

    function test_WithZeroParticipantFee() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        h.participantFee = 0;
        h.agencyFeePercentage = 0; // Must be 0 if participantFee is 0

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test28", h, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 tokensToSend = h.payoutAmount + (h.payoutAmount * feePercentage) / PERCENTAGE_BASE;

        (uint96 gasFee,,) = hyperlogueCreator.getInitiatorPlatformFee();
        vm.prank(creator);
        hyperlogueCreator.createHyperlogue{value: gasFee}("test28", signature, tokensToSend, deadline, h);

        Hyperlogue memory stored = hyperlogueCreator.getHyperlogue("test28");
        assertEq(stored.participantFee, 0, "Should accept zero participant fee");
    }

    // =========================================================================
    // Integration tests - Multiple Hyperlogues
    // =========================================================================

    function test_CreateMultipleDifferentIds() public {
        Hyperlogue memory h = getDefaultHyperlogue0();

        // Create 5 different hyperlogues
        for (uint256 i = 0; i < 5; i++) {
            string memory id = string(abi.encodePacked("hyperlogue", vm.toString(i)));
            createHyperlogue(id, h);
        }

        // Verify all exist and are independent
        for (uint256 i = 0; i < 5; i++) {
            string memory id = string(abi.encodePacked("hyperlogue", vm.toString(i)));
            Hyperlogue memory stored = hyperlogueCreator.getHyperlogue(id);
            assertEq(stored.creator, creator, "Each hyperlogue should exist independently");
            assertEq(stored.payoutAmount, h.payoutAmount, "Payout amounts should match");
        }
    }

    function test_WithEmptyStringId() public {
        Hyperlogue memory h = getDefaultHyperlogue0();

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("", h, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 tokensToSend = h.payoutAmount + (h.payoutAmount * feePercentage) / PERCENTAGE_BASE;

        (uint96 gasFee,,) = hyperlogueCreator.getInitiatorPlatformFee();
        vm.prank(creator);
        hyperlogueCreator.createHyperlogue{value: gasFee}("", signature, tokensToSend, deadline, h);

        Hyperlogue memory stored = hyperlogueCreator.getHyperlogue("");
        assertEq(stored.creator, creator, "Should accept empty string as ID");
    }

    // =========================================================================
    // Increase Max Participants Tests
    // =========================================================================

    function test_IncreaseMaxParticipants_FundedHyperlogue() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        h.maxParticipants = 50;
        createHyperlogue("funded_inc1", h);

        // Expect event emission
        vm.expectEmit(true, true, true, true, address(hyperlogueCreator));
        emit MaxParticipantsIncreased("funded_inc1", 50, 100);

        // Increase from 50 to 100 (free for funded hyperlogues)
        vm.prank(creator);
        hyperlogueCreator.increaseMaxParticipants{value: 0.00002 ether}("funded_inc1", 100);

        // Verify state change
        Hyperlogue memory stored = hyperlogueCreator.getHyperlogue("funded_inc1");
        assertEq(stored.maxParticipants, 100);
    }

    function test_RevertWhen_IncreaseMaxParticipants_FundedHyperlogue_NotCreator() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        h.maxParticipants = 50;
        createHyperlogue("funded_inc3", h);

        address notCreator = address(999);
        vm.deal(notCreator, 1 ether);
        vm.prank(notCreator);
        vm.expectRevert(SenderNotHyperlogueCreator.selector);
        hyperlogueCreator.increaseMaxParticipants{value: 0.00002 ether}("funded_inc3", 100);
    }

    function test_RevertWhen_IncreaseMaxParticipants_FundedHyperlogue_AfterDeadline() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        h.maxParticipants = 50;
        createHyperlogue("funded_inc4", h);

        // Warp to after submission end time
        vm.warp(h.submissionEndTime + 1);

        vm.prank(creator);
        vm.expectRevert(CannotIncreaseMaxParticipantsAfterSubmissionEndTime.selector);
        hyperlogueCreator.increaseMaxParticipants{value: 0.00002 ether}("funded_inc4", 100);
    }

    function test_RevertWhen_IncreaseMaxParticipants_FundedHyperlogue_NotGreater() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        h.maxParticipants = 50;
        createHyperlogue("funded_inc5", h);

        vm.prank(creator);
        vm.expectRevert(NewMaxParticipantsMustBeGreaterThanCurrent.selector);
        hyperlogueCreator.increaseMaxParticipants{value: 0.00002 ether}("funded_inc5", 50); // Same value
    }

    function test_RevertWhen_IncreaseMaxParticipants_FundedHyperlogue_Rejected() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        h.maxParticipants = 50;
        createHyperlogue("funded_inc_rejected", h);

        // Reject the hyperlogue
        vm.prank(owner);
        hyperlogueCreator.rejectHyperlogue("funded_inc_rejected");

        vm.prank(creator);
        vm.expectRevert(HLAlreadyRejected.selector);
        hyperlogueCreator.increaseMaxParticipants{value: 0.00002 ether}("funded_inc_rejected", 100);
    }

    // =========================================================================
    // Default Behavior and Edge Cases
    // =========================================================================

    function test_CreateFundedHyperlogue_WithZeroDefaultsToUnlimited() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        h.maxParticipants = 0; // Pass 0 to use default

        createHyperlogue("funded_zero", h);

        Hyperlogue memory stored = hyperlogueCreator.getHyperlogue("funded_zero");
        assertEq(stored.maxParticipants, type(uint32).max, "Should default to unlimited");
        assertEq(stored.creator, creator, "Creator should be set");
        assertEq(uint8(stored.hyperlogueType), uint8(HyperlogueType.Funded), "Type should be funded");
    }

    function test_RevertWhen_FundedMaxParticipantsBelowMinimum() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        h.maxParticipants = 10; // Below minimum (12)

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test_below_min", h, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 tokensToSend = h.payoutAmount + (h.payoutAmount * feePercentage) / PERCENTAGE_BASE;

        (uint96 gasFee,,) = hyperlogueCreator.getInitiatorPlatformFee();
        vm.prank(creator);
        vm.expectRevert(MaxParticipantsBelowMinimumThreshold.selector);
        hyperlogueCreator.createHyperlogue{value: gasFee}("test_below_min", signature, tokensToSend, deadline, h);
    }

    function test_CreateFundedHyperlogue_ExactlyAtMinimum() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        (uint32 minimum,,) = hyperlogueCreator.getMinimumMaxParticipants();
        h.maxParticipants = minimum; // Exactly at minimum (12)

        createHyperlogue("funded_exact_min", h);

        Hyperlogue memory stored = hyperlogueCreator.getHyperlogue("funded_exact_min");
        assertEq(stored.maxParticipants, minimum, "Should accept exactly at minimum");
    }

    // =========================================================================
    // Additional Join Tests - Edge Cases and Coverage
    // =========================================================================

    function test_JoinFundedHyperlogue_WithZeroParticipantFee() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        h.participantFee = 0;
        h.agencyFeePercentage = 0;
        createHyperlogue("join_zero_fee", h);

        uint256 deadline = block.timestamp + 1000;
        bytes32 joinDigest = hyperlogueCreator.getJoinHyperlogueDigest("join_zero_fee", participant1, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), joinDigest);
        bytes memory joinSignature = abi.encodePacked(r, s, v);

        vm.warp(h.submissionStartTime + 1);
        vm.prank(participant1);
        hyperlogueCreator.joinHyperlogue{value: 0.0001 ether}("join_zero_fee", 0, joinSignature, deadline);

        address[] memory participants = hyperlogueCreator.getParticipants("join_zero_fee");
        assertEq(participants.length, 1);
        assertEq(participants[0], participant1);
    }

    function test_JoinFundedHyperlogue_MultipleParticipants() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        h.maxParticipants = 20;
        createHyperlogue("join_multi", h);

        uint256 participantFee = h.participantFee;
        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 minContributionFee = (participantFee * feePercentage) / PERCENTAGE_BASE;
        uint256 tokensToSend = participantFee + minContributionFee;
        uint256 deadline = block.timestamp + 1000;

        vm.warp(h.submissionStartTime + 1);

        // Join with participant1
        {
            bytes32 joinDigest = hyperlogueCreator.getJoinHyperlogueDigest("join_multi", participant1, deadline);
            (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), joinDigest);
            vm.prank(participant1);
            hyperlogueCreator.joinHyperlogue{value: 0.0001 ether}(
                "join_multi", tokensToSend, abi.encodePacked(r, s, v), deadline
            );
        }

        // Join with participant2
        {
            bytes32 joinDigest = hyperlogueCreator.getJoinHyperlogueDigest("join_multi", participant2, deadline);
            (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), joinDigest);
            vm.prank(participant2);
            hyperlogueCreator.joinHyperlogue{value: 0.0001 ether}(
                "join_multi", tokensToSend, abi.encodePacked(r, s, v), deadline
            );
        }

        address[] memory participants = hyperlogueCreator.getParticipants("join_multi");
        assertEq(participants.length, 2);
    }

    function test_JoinFundedHyperlogue_OverpaymentAccepted() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        h.agencyFeePercentage = 500; // 5% agency fee
        createHyperlogue("join_overpay", h);

        uint256 participantFee = h.participantFee;
        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 minContributionFee = (participantFee * feePercentage) / PERCENTAGE_BASE;
        uint256 tokensToSend = participantFee + minContributionFee;
        uint256 overpayment = tokensToSend * 2; // Send double

        Hyperlogue memory beforeJoin = hyperlogueCreator.getHyperlogue("join_overpay");

        vm.warp(h.submissionStartTime + 1);
        joinHyperlogueFrom(participant1, "join_overpay", overpayment);

        Hyperlogue memory afterJoin = hyperlogueCreator.getHyperlogue("join_overpay");

        // Verify overpayment was recorded
        assertEq(hyperlogueCreator.getHyperlogueAmountPaid("join_overpay", participant1), overpayment);

        // Read actual fee increases from contract storage
        uint256 contributionFeeIncrease = afterJoin.contributionFee - beforeJoin.contributionFee;
        uint256 agencyFeeIncrease = afterJoin.agencyFee - beforeJoin.agencyFee;
        uint256 payoutIncrease = afterJoin.payoutAmount - beforeJoin.payoutAmount;

        // Calculate expected values based on contract logic (proportional calculation)
        uint256 expectedContributionFee = (overpayment * minContributionFee) / tokensToSend;
        uint256 remainingAfterContribution = overpayment - expectedContributionFee;
        uint256 expectedAgencyFee = (remainingAfterContribution * 500) / PERCENTAGE_BASE;
        uint256 expectedPayoutIncrease = remainingAfterContribution - expectedAgencyFee;

        // Verify exact fee calculations
        assertEq(contributionFeeIncrease, expectedContributionFee);
        assertEq(agencyFeeIncrease, expectedAgencyFee);
        assertEq(payoutIncrease, expectedPayoutIncrease);

        // Verify total accounting: all fees must sum to overpayment
        assertEq(contributionFeeIncrease + agencyFeeIncrease + payoutIncrease, overpayment);
    }

    function test_RevertWhen_JoinFundedHyperlogue_InsufficientTokens() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        createHyperlogue("join_insufficient", h);

        uint256 participantFee = h.participantFee;
        uint256 insufficientTokens = participantFee - 1; // Send less than required

        uint256 deadline = block.timestamp + 1000;
        bytes32 joinDigest = hyperlogueCreator.getJoinHyperlogueDigest("join_insufficient", participant1, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), joinDigest);
        bytes memory joinSignature = abi.encodePacked(r, s, v);

        vm.warp(h.submissionStartTime + 1);
        vm.prank(participant1);
        vm.expectRevert(SafeERC20WithTaxCheck.SafeERC20WithTaxCheck_MinimumAmountNotMet.selector);
        hyperlogueCreator.joinHyperlogue{value: 0.0001 ether}(
            "join_insufficient", insufficientTokens, joinSignature, deadline
        );
    }

    function test_RevertWhen_JoinFundedHyperlogue_BeforeSubmissionStart() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        createHyperlogue("join_early", h);

        uint256 participantFee = h.participantFee;
        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 minContributionFee = (participantFee * feePercentage) / PERCENTAGE_BASE;
        uint256 tokensToSend = participantFee + minContributionFee;

        uint256 deadline = block.timestamp + 1000;
        bytes32 joinDigest = hyperlogueCreator.getJoinHyperlogueDigest("join_early", participant1, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), joinDigest);
        bytes memory joinSignature = abi.encodePacked(r, s, v);

        // Try to join before submission start time
        vm.warp(h.submissionStartTime - 1);
        vm.prank(participant1);
        vm.expectRevert(CannotJoinBeforeSubmissionStartTime.selector);
        hyperlogueCreator.joinHyperlogue{value: 0.0001 ether}("join_early", tokensToSend, joinSignature, deadline);
    }

    function test_JoinFundedHyperlogue_WithMaximumAgencyFee() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        h.agencyFeePercentage = 1000; // 10% (maximum allowed)
        createHyperlogue("join_max_agency", h);

        Hyperlogue memory beforeJoin = hyperlogueCreator.getHyperlogue("join_max_agency");

        uint256 tokensToSend;
        uint256 expectedAgencyFeeIncrease;
        uint256 expectedContributionFeeIncrease;
        uint256 expectedPayoutIncrease;
        {
            uint256 participantFee = h.participantFee;
            (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
            uint256 minContributionFee = (participantFee * feePercentage) / PERCENTAGE_BASE;
            tokensToSend = participantFee + minContributionFee;

            // Calculate expected fees with 10% agency fee
            expectedAgencyFeeIncrease = (participantFee * 1000) / PERCENTAGE_BASE;
            expectedContributionFeeIncrease = minContributionFee;
            expectedPayoutIncrease = participantFee - expectedAgencyFeeIncrease;
        }

        uint256 deadline = block.timestamp + 1000;
        bytes32 joinDigest = hyperlogueCreator.getJoinHyperlogueDigest("join_max_agency", participant1, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), joinDigest);
        bytes memory joinSignature = abi.encodePacked(r, s, v);

        vm.warp(h.submissionStartTime + 1);
        vm.prank(participant1);
        hyperlogueCreator.joinHyperlogue{value: 0.0001 ether}("join_max_agency", tokensToSend, joinSignature, deadline);

        Hyperlogue memory afterJoin = hyperlogueCreator.getHyperlogue("join_max_agency");

        // Verify exact agency fee calculation with maximum 10%
        assertEq(
            afterJoin.agencyFee - beforeJoin.agencyFee,
            expectedAgencyFeeIncrease,
            "Agency fee should be exactly 10% of participant fee"
        );
        assertEq(
            afterJoin.contributionFee - beforeJoin.contributionFee,
            expectedContributionFeeIncrease,
            "Contribution fee should match calculation"
        );
        assertEq(
            afterJoin.payoutAmount - beforeJoin.payoutAmount,
            expectedPayoutIncrease,
            "Payout should be participant fee minus agency fee"
        );
    }

    // =========================================================================
    // Reject Hyperlogue Tests
    // =========================================================================

    function test_rejectHyperlogue_success() public {
        Hyperlogue memory h = getDefaultHyperlogue0();

        uint256 creatorUSDCBefore = usdc.balanceOf(creator);

        createHyperlogue("reject1", h);

        // Reject before submission starts
        vm.prank(owner);
        hyperlogueCreator.rejectHyperlogue("reject1");

        // Verify creator got refunded
        uint256 creatorUSDCAfter = usdc.balanceOf(creator);
        assertEq(creatorUSDCAfter, creatorUSDCBefore, "Creator should get full refund");

        // Verify hyperlogue is marked as rejected
        assertTrue(hyperlogueCreator.isHyperlogueRejected("reject1"), "Hyperlogue should be marked as rejected");
    }

    function test_rejectHyperlogue_withZeroPayoutAmount() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        h.payoutAmount = 0;
        h.participantFee = 100 * 1e6;
        h.agencyFeePercentage = 0;

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("reject2", h, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        (uint96 gasFee,,) = hyperlogueCreator.getInitiatorPlatformFee();
        vm.prank(creator);
        hyperlogueCreator.createHyperlogue{value: gasFee}("reject2", signature, 0, deadline, h);

        // No refund expected since no tokens were sent
        vm.prank(owner);
        hyperlogueCreator.rejectHyperlogue("reject2");

        // Verify hyperlogue is marked as rejected
        assertTrue(hyperlogueCreator.isHyperlogueRejected("reject2"), "Hyperlogue should be marked as rejected");
    }

    function test_rejectHyperlogue_cannotJoinAfterRejection() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        createHyperlogue("reject3", h);

        // Reject the hyperlogue
        vm.prank(owner);
        hyperlogueCreator.rejectHyperlogue("reject3");

        // Verify hyperlogue is marked as rejected
        assertTrue(hyperlogueCreator.isHyperlogueRejected("reject3"), "Hyperlogue should be marked as rejected");

        // Try to join after rejection
        uint256 participantFee = h.participantFee;
        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 minContributionFee = (participantFee * feePercentage) / PERCENTAGE_BASE;
        uint256 tokensToSend = participantFee + minContributionFee;

        vm.warp(h.submissionStartTime + 1);

        uint256 deadline = block.timestamp + 1000;
        bytes32 joinDigest = hyperlogueCreator.getJoinHyperlogueDigest("reject3", participant1, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), joinDigest);
        bytes memory joinSignature = abi.encodePacked(r, s, v);

        vm.prank(participant1);
        vm.expectRevert(CannotJoinRejectedHL.selector);
        hyperlogueCreator.joinHyperlogue{value: 0.0001 ether}("reject3", tokensToSend, joinSignature, deadline);
    }

    function test_RevertWhen_rejectNonexistentHyperlogue() public {
        vm.prank(owner);
        vm.expectRevert(HyperlogueNotExists.selector);
        hyperlogueCreator.rejectHyperlogue("nonexistent");
    }

    function test_RevertWhen_rejectAfterSubmissionStartTime() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        createHyperlogue("reject4", h);

        // Warp to after submission start time
        vm.warp(h.submissionStartTime + 1);

        vm.prank(owner);
        vm.expectRevert(CannotRejectAfterSubmissionStartTime.selector);
        hyperlogueCreator.rejectHyperlogue("reject4");
    }

    function test_RevertWhen_rejectAtSubmissionStartTime() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        createHyperlogue("reject5", h);

        // Warp to exactly submission start time
        vm.warp(h.submissionStartTime);

        vm.prank(owner);
        vm.expectRevert(CannotRejectAfterSubmissionStartTime.selector);
        hyperlogueCreator.rejectHyperlogue("reject5");
    }

    function test_RevertWhen_rejectAlreadyRejected() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        createHyperlogue("reject6", h);

        vm.startPrank(owner);
        hyperlogueCreator.rejectHyperlogue("reject6");

        // Verify hyperlogue is marked as rejected
        assertTrue(hyperlogueCreator.isHyperlogueRejected("reject6"), "Hyperlogue should be marked as rejected");

        // Try to reject again
        vm.expectRevert(HLAlreadyRejected.selector);
        hyperlogueCreator.rejectHyperlogue("reject6");
        vm.stopPrank();
    }

    function test_RevertWhen_rejectNotMaintainer() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        createHyperlogue("reject7", h);

        address notMaintainer = address(0x999);
        vm.prank(notMaintainer);
        vm.expectRevert();
        hyperlogueCreator.rejectHyperlogue("reject7");
    }

    /// @notice SECURITY TEST: Verifies fix for double refund exploit
    /// @dev Before fix: Creator could get refunded via rejectHyperlogue() AND refundHyperlogue()
    /// @dev After fix: hyperlogueRefunded flag prevents double refund
    function test_rejectHyperlogue_preventsDoubleRefund() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        h.minimumParticipants = 2; // Require 2 participants
        createHyperlogue("doubleRefund", h);

        uint256 creatorBalanceBefore = usdc.balanceOf(creator);
        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 expectedRefund = h.payoutAmount + (h.payoutAmount * feePercentage) / PERCENTAGE_BASE;

        // Step 1: Reject hyperlogue (creator gets refunded once)
        vm.prank(owner);
        hyperlogueCreator.rejectHyperlogue("doubleRefund");

        uint256 creatorBalanceAfterReject = usdc.balanceOf(creator);
        assertEq(
            creatorBalanceAfterReject - creatorBalanceBefore,
            expectedRefund,
            "Creator should receive refund from reject"
        );

        // Step 2: Warp past submission end time
        vm.warp(h.submissionEndTime + 1);

        // Step 3: Try to refund via refundHyperlogue (should NOT refund creator again)
        hyperlogueCreator.refundHyperlogue("doubleRefund", 0, 10, true);

        uint256 creatorBalanceAfterRefund = usdc.balanceOf(creator);
        assertEq(
            creatorBalanceAfterRefund,
            creatorBalanceAfterReject,
            "Creator should NOT be refunded twice - balance should remain the same"
        );

        // Verify total refund is correct (only once)
        assertEq(
            creatorBalanceAfterRefund - creatorBalanceBefore, expectedRefund, "Total refund should be exactly once"
        );
    }

    // =========================================================================
    // Refund Hyperlogue Tests
    // =========================================================================

    function test_refundHyperlogue_belowMinimumParticipants() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        h.minimumParticipants = 3;
        createHyperlogue("refund1", h);

        uint256 participantFee = h.participantFee;
        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 minContributionFee = (participantFee * feePercentage) / PERCENTAGE_BASE;
        uint256 tokensToSend = participantFee + minContributionFee;

        // Only 2 participants join (below minimum of 3)
        vm.warp(h.submissionStartTime + 1);
        joinHyperlogueFrom(participant1, "refund1", tokensToSend);
        joinHyperlogueFrom(participant2, "refund1", tokensToSend);

        // Warp past submission end time
        vm.warp(h.submissionEndTime + 1);

        uint256 creatorBalanceBefore = usdc.balanceOf(creator);
        uint256 participant1BalanceBefore = usdc.balanceOf(participant1);
        uint256 participant2BalanceBefore = usdc.balanceOf(participant2);

        // Refund all participants in one batch
        hyperlogueCreator.refundHyperlogue("refund1", 0, 10, true);

        // Verify refunds
        uint256 expectedCreatorRefund = h.payoutAmount + (h.payoutAmount * feePercentage) / PERCENTAGE_BASE;
        assertEq(usdc.balanceOf(creator) - creatorBalanceBefore, expectedCreatorRefund, "Creator should be refunded");
        assertEq(
            usdc.balanceOf(participant1) - participant1BalanceBefore, tokensToSend, "Participant1 should be refunded"
        );
        assertEq(
            usdc.balanceOf(participant2) - participant2BalanceBefore, tokensToSend, "Participant2 should be refunded"
        );
    }

    function test_refundHyperlogue_batchProcessing() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        h.minimumParticipants = 10;
        h.maxParticipants = 15;
        createHyperlogue("refund2", h);

        uint256 participantFee = h.participantFee;
        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 minContributionFee = (participantFee * feePercentage) / PERCENTAGE_BASE;
        uint256 tokensToSend = participantFee + minContributionFee;

        // 5 participants join (below minimum of 10)
        vm.warp(h.submissionStartTime + 1);
        for (uint256 i = 0; i < 5; i++) {
            address participant = address(uint160(0xa00 + i));
            setupParticipant(participant, 500_000 * 1e6);
            joinHyperlogueFrom(participant, "refund2", tokensToSend);
        }

        vm.warp(h.submissionEndTime + 1);

        // Refund in batches of 2
        hyperlogueCreator.refundHyperlogue("refund2", 0, 2, true);
        hyperlogueCreator.refundHyperlogue("refund2", 2, 2, true);
        hyperlogueCreator.refundHyperlogue("refund2", 4, 2, true);

        // Verify all participants were refunded
        uint256 expectedCreatorRefund = h.payoutAmount + (h.payoutAmount * feePercentage) / PERCENTAGE_BASE;
        uint256 creatorBalance = usdc.balanceOf(creator);
        // Creator should have their initial balance back (they got refunded)
        assertEq(creatorBalance, 1_000_000 * 1e6, "Creator should have been refunded");

        for (uint256 i = 0; i < 5; i++) {
            address participant = address(uint160(0xa00 + i));
            uint256 balance = usdc.balanceOf(participant);
            // Each participant should have their 500k back (they got refunded their tokensToSend)
            assertEq(balance, 500_000 * 1e6, "Participant should have been refunded exact amount");
        }
    }

    function test_RevertWhen_refundNonexistentHyperlogue() public {
        vm.warp(block.timestamp + 2000);

        // Try to refund a hyperlogue that doesn't exist
        // When hyperlogue doesn't exist, minimumParticipants is 0, so it reverts with ReachedMinimumParticipants
        vm.expectRevert(ReachedMinimumParticipants.selector);
        hyperlogueCreator.refundHyperlogue("nonexistent", 0, 10, true);
    }

    function test_RevertWhen_refundBeforeSubmissionEndTime() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        h.minimumParticipants = 2;
        createHyperlogue("refund5", h);

        // Warp inside submission period
        vm.warp(h.submissionStartTime + 500);

        vm.expectRevert(CannotRefundBeforeSubmissionEndTime.selector);
        hyperlogueCreator.refundHyperlogue("refund5", 0, 10, true);
    }

    function test_RevertWhen_refundReachedMinimumParticipants() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        h.minimumParticipants = 1;
        createHyperlogue("refund6", h);

        uint256 participantFee = h.participantFee;
        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 minContributionFee = (participantFee * feePercentage) / PERCENTAGE_BASE;
        uint256 tokensToSend = participantFee + minContributionFee;

        vm.warp(h.submissionStartTime + 1);
        joinHyperlogueFrom(participant1, "refund6", tokensToSend);

        // Now minimum is reached
        vm.warp(h.submissionEndTime + 1);

        vm.expectRevert(ReachedMinimumParticipants.selector);
        hyperlogueCreator.refundHyperlogue("refund6", 0, 10, true);
    }

    function test_refundHyperlogue_multipleCallsIdempotent() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        h.minimumParticipants = 3;
        createHyperlogue("refund7", h);

        uint256 participantFee = h.participantFee;
        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 minContributionFee = (participantFee * feePercentage) / PERCENTAGE_BASE;
        uint256 tokensToSend = participantFee + minContributionFee;

        vm.warp(h.submissionStartTime + 1);
        joinHyperlogueFrom(participant1, "refund7", tokensToSend);

        vm.warp(h.submissionEndTime + 1);

        uint256 participant1BalanceBefore = usdc.balanceOf(participant1);

        // First refund
        hyperlogueCreator.refundHyperlogue("refund7", 0, 10, true);

        uint256 participant1BalanceAfter = usdc.balanceOf(participant1);
        assertEq(participant1BalanceAfter - participant1BalanceBefore, tokensToSend, "Should refund once");

        // Second refund call should not transfer again
        uint256 balanceBeforeSecondCall = usdc.balanceOf(participant1);
        hyperlogueCreator.refundHyperlogue("refund7", 0, 10, true);
        assertEq(usdc.balanceOf(participant1), balanceBeforeSecondCall, "Should not refund twice");
    }

    // =========================================================================
    // Skip Creator Refund Tests - Funded Hyperlogues
    // =========================================================================

    function test_refundHyperlogue_SkipCreatorRefund() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        h.participantFee = 50 * 1e6;
        h.minimumParticipants = 5;
        createHyperlogue("skipCreator", h);

        // Warp to submission period
        vm.warp(h.submissionStartTime + 1);

        // Join with participants (50 USDC + 1% fee = 50.5 USDC)
        uint256 tokensToSend = 50 * 1e6 + (50 * 1e6 * 100 / 10_000);
        joinHyperlogueFrom(participant1, "skipCreator", tokensToSend);
        joinHyperlogueFrom(participant2, "skipCreator", tokensToSend);

        // Warp past submission end
        vm.warp(h.submissionEndTime + 1);

        uint256 creatorBalanceBefore = usdc.balanceOf(creator);
        uint256 participant1BalanceBefore = usdc.balanceOf(participant1);
        uint256 participant2BalanceBefore = usdc.balanceOf(participant2);

        // Refund participants only (skip creator)
        hyperlogueCreator.refundHyperlogue("skipCreator", 0, 10, false);

        // Creator NOT refunded (1010 USDC stays in contract)
        assertEq(usdc.balanceOf(creator), creatorBalanceBefore, "Creator should not be refunded when skipped");

        // Participants refunded (50.5 USDC each)
        assertEq(
            usdc.balanceOf(participant1),
            participant1BalanceBefore + tokensToSend,
            "Participant1 should receive 50.5 USDC"
        );
        assertEq(
            usdc.balanceOf(participant2),
            participant2BalanceBefore + tokensToSend,
            "Participant2 should receive 50.5 USDC"
        );

        // Now refund creator separately (1010 USDC)
        hyperlogueCreator.refundHyperlogue("skipCreator", 0, 0, true);
        assertEq(
            usdc.balanceOf(creator),
            creatorBalanceBefore + 1010 * 1e6,
            "Creator should receive 1010 USDC on separate call"
        );
    }

    // =========================================================================
    // postPayoutRoot Tests - Funded Hyperlogues
    // =========================================================================

    function test_postPayoutRoot_Success_ByCreator() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        createHyperlogue("payout1", h);

        bytes32 payoutRoot = keccak256(abi.encodePacked(participant1, uint256(100 * 1e6)));
        bytes32 digest = hyperlogueCreator.getMerkleRootDigest("payout1", payoutRoot);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        // Warp after submission end time but before max release time
        vm.warp(h.submissionEndTime + 1);

        vm.expectEmit(true, true, true, true, address(hyperlogueCreator));
        emit HyperloguePayoutRootSet("payout1", payoutRoot);

        vm.prank(creator);
        hyperlogueCreator.postPayoutRoot("payout1", payoutRoot, signature);

        bytes32 storedRoot = hyperlogueCreator.getHyperlogueRoot("payout1");
        assertEq(storedRoot, payoutRoot);
    }

    function test_postPayoutRoot_Success_ByRelayerAfterMaxReleaseTime() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        createHyperlogue("payout2", h);

        bytes32 payoutRoot = keccak256(abi.encodePacked(participant1));
        bytes32 digest = hyperlogueCreator.getMerkleRootDigest("payout2", payoutRoot);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        // Warp past max release time
        vm.warp(h.maxReleaseTimeByAgent + 1);

        vm.expectEmit(true, true, true, true, address(hyperlogueCreator));
        emit HyperloguePayoutRootSet("payout2", payoutRoot);

        vm.prank(relayer);
        hyperlogueCreator.postPayoutRoot("payout2", payoutRoot, signature);

        bytes32 storedRoot = hyperlogueCreator.getHyperlogueRoot("payout2");
        assertEq(storedRoot, payoutRoot);
    }

    function test_RevertWhen_postPayoutRoot_BeforeSubmissionEndTime() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        createHyperlogue("payout3", h);

        bytes32 payoutRoot = keccak256(abi.encodePacked(participant1));
        bytes32 digest = hyperlogueCreator.getMerkleRootDigest("payout3", payoutRoot);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        vm.warp(h.submissionEndTime - 1);

        vm.prank(creator);
        vm.expectRevert(NotYetSubmissionEndTime.selector);
        hyperlogueCreator.postPayoutRoot("payout3", payoutRoot, signature);
    }

    function test_RevertWhen_postPayoutRoot_NotCreatorBeforeMaxReleaseTime() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        createHyperlogue("payout4", h);

        bytes32 payoutRoot = keccak256(abi.encodePacked(participant1));
        bytes32 digest = hyperlogueCreator.getMerkleRootDigest("payout4", payoutRoot);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        vm.warp(h.submissionEndTime + 1);

        vm.prank(address(0x999));
        vm.expectRevert(SenderNotHyperlogueCreator.selector);
        hyperlogueCreator.postPayoutRoot("payout4", payoutRoot, signature);
    }

    function test_postPayoutRoot_Success_ByCreatorAfterMaxReleaseTime() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        createHyperlogue("payout5", h);

        bytes32 payoutRoot = keccak256(abi.encodePacked(participant1));
        bytes32 digest = hyperlogueCreator.getMerkleRootDigest("payout5", payoutRoot);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        vm.warp(h.maxReleaseTimeByAgent + 1);

        vm.expectEmit(true, true, true, true, address(hyperlogueCreator));
        emit HyperloguePayoutRootSet("payout5", payoutRoot);

        vm.prank(creator);
        hyperlogueCreator.postPayoutRoot("payout5", payoutRoot, signature);

        bytes32 storedRoot = hyperlogueCreator.getHyperlogueRoot("payout5");
        assertEq(storedRoot, payoutRoot);
    }

    function test_RevertWhen_postPayoutRoot_NotRelayerOrCreatorAfterMaxReleaseTime() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        createHyperlogue("payout5b", h);

        bytes32 payoutRoot = keccak256(abi.encodePacked(participant1));
        bytes32 digest = hyperlogueCreator.getMerkleRootDigest("payout5b", payoutRoot);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        vm.warp(h.maxReleaseTimeByAgent + 1);

        vm.prank(participant1);
        vm.expectRevert(SenderNotIdealogi.selector);
        hyperlogueCreator.postPayoutRoot("payout5b", payoutRoot, signature);
    }

    function test_RevertWhen_postPayoutRoot_InvalidSignature() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        createHyperlogue("payout6", h);

        bytes32 payoutRoot = keccak256(abi.encodePacked(participant1));
        bytes memory invalidSignature = new bytes(65);

        vm.warp(h.submissionEndTime + 1);

        vm.prank(creator);
        vm.expectRevert(InvalidMerkleRootSignature.selector);
        hyperlogueCreator.postPayoutRoot("payout6", payoutRoot, invalidSignature);
    }

    function test_RevertWhen_postPayoutRoot_RootAlreadySet() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        createHyperlogue("payout7", h);

        bytes32 payoutRoot = keccak256(abi.encodePacked(participant1));
        bytes32 digest = hyperlogueCreator.getMerkleRootDigest("payout7", payoutRoot);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        vm.warp(h.submissionEndTime + 1);

        vm.prank(creator);
        hyperlogueCreator.postPayoutRoot("payout7", payoutRoot, signature);

        // Try to post again
        vm.prank(creator);
        vm.expectRevert(RootAlreadySet.selector);
        hyperlogueCreator.postPayoutRoot("payout7", payoutRoot, signature);
    }

    // =========================================================================
    // Claim Tests - claimFromHyperlogue & claimFeesFromHyperlogue
    // =========================================================================

    // -------------------------------------------------------------------------
    // Helper: Create merkle tree leaves for payouts
    // -------------------------------------------------------------------------
    function createPayoutLeaves(address[] memory recipients, uint256[] memory amounts)
        internal
        pure
        returns (bytes32[] memory)
    {
        require(recipients.length == amounts.length, "Length mismatch");
        bytes32[] memory leaves = new bytes32[](recipients.length);
        for (uint256 i = 0; i < recipients.length; i++) {
            leaves[i] = keccak256(bytes.concat(keccak256(abi.encode(recipients[i], amounts[i]))));
        }
        return leaves;
    }

    // -------------------------------------------------------------------------
    // Helper: Get merkle root using FFI
    // -------------------------------------------------------------------------
    function getMerkleTreeRoot(bytes32[] memory leaves) internal returns (bytes32) {
        string[] memory inputs = new string[](4);
        inputs[0] = "npx";
        inputs[1] = "ts-node";
        inputs[2] = "./ffi/merkle_tree.ts";
        inputs[3] = string(abi.encodePacked("--leaves=", stringifyBytes32Array(leaves)));

        bytes memory result = vm.ffi(inputs);
        return abi.decode(result, (bytes32));
    }

    // -------------------------------------------------------------------------
    // Helper: Get merkle proof using FFI
    // -------------------------------------------------------------------------
    function getMerkleProof(bytes32[] memory leaves, bytes32 targetLeaf) internal returns (bytes32[] memory) {
        string[] memory inputs = new string[](5);
        inputs[0] = "npx";
        inputs[1] = "ts-node";
        inputs[2] = "./ffi/merkle_proof.ts";
        inputs[3] = string(abi.encodePacked("--leaves=", stringifyBytes32Array(leaves)));
        inputs[4] = string(abi.encodePacked("--targetLeaf=", bytes32ToHexString(targetLeaf)));

        bytes memory result = vm.ffi(inputs);
        return abi.decode(result, (bytes32[]));
    }

    // -------------------------------------------------------------------------
    // Helper: Convert bytes32 array to string
    // -------------------------------------------------------------------------
    function stringifyBytes32Array(bytes32[] memory data) internal pure returns (string memory) {
        string memory result = "[";
        for (uint256 i = 0; i < data.length; i++) {
            result = string(
                abi.encodePacked(result, "\"", bytes32ToHexString(data[i]), "\"", i == data.length - 1 ? "]" : ",")
            );
        }
        return result;
    }

    // -------------------------------------------------------------------------
    // Helper: Convert bytes32 to hex string
    // -------------------------------------------------------------------------
    function bytes32ToHexString(bytes32 _bytes32) internal pure returns (string memory) {
        bytes memory hexAlphabet = "0123456789abcdef";
        bytes memory str = new bytes(64);
        for (uint256 i = 0; i < 32; i++) {
            str[i * 2] = hexAlphabet[uint256(uint8(_bytes32[i] >> 4))];
            str[1 + i * 2] = hexAlphabet[uint256(uint8(_bytes32[i] & 0x0f))];
        }
        return string(str);
    }

    // =========================================================================
    // Positive Tests - claimFromHyperlogue
    // =========================================================================

    function test_claimFromHyperlogue_Success() public {
        // Create hyperlogue with agency fee
        Hyperlogue memory h = getDefaultHyperlogue0();
        h.agencyFeePercentage = 500; // 5%
        createHyperlogue("claim1", h);

        // Join with participants
        vm.warp(h.submissionStartTime + 1);
        joinHyperlogueFrom(participant1, "claim1", h.participantFee * 2);
        joinHyperlogueFrom(participant2, "claim1", h.participantFee * 2);

        // Create merkle tree for payouts
        address[] memory recipients = new address[](2);
        recipients[0] = participant1;
        recipients[1] = participant2;

        uint256[] memory amounts = new uint256[](2);
        amounts[0] = 500 * 1e6; // 500 USDC
        amounts[1] = 300 * 1e6; // 300 USDC

        bytes32[] memory leaves = createPayoutLeaves(recipients, amounts);
        bytes32 root = getMerkleTreeRoot(leaves);

        // Post payout root
        vm.warp(h.submissionEndTime + 1);
        bytes32 rootDigest = hyperlogueCreator.getMerkleRootDigest("claim1", root);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), rootDigest);

        vm.prank(creator);
        hyperlogueCreator.postPayoutRoot("claim1", root, abi.encodePacked(r, s, v));

        // Get proof for participant1
        bytes32[] memory proof = getMerkleProof(leaves, leaves[0]);

        // Record balances and stored data before claim
        uint256 p1Before = usdc.balanceOf(participant1);
        uint256 treasuryBefore = usdc.balanceOf(owner);
        uint256 creatorBefore = usdc.balanceOf(creator);
        Hyperlogue memory storedBefore = hyperlogueCreator.getHyperlogue("claim1");

        // Claim from participant1
        vm.expectEmit(true, true, true, true, address(hyperlogueCreator));
        emit ClaimedFromHyperlogue("claim1", participant1, amounts[0]);

        vm.prank(participant1);
        hyperlogueCreator.claimFromHyperlogue("claim1", amounts[0], proof, address(0));

        // Verify balances after claim
        assertEq(usdc.balanceOf(participant1) - p1Before, amounts[0], "Participant1 should receive claimed amount");
        assertEq(
            usdc.balanceOf(owner) - treasuryBefore,
            storedBefore.contributionFee,
            "Treasury should receive contribution fee"
        );

        assertEq(usdc.balanceOf(creator) - creatorBefore, storedBefore.agencyFee, "Creator should receive agency fee");

        // Verify fees are marked as claimed
        Hyperlogue memory storedAfter = hyperlogueCreator.getHyperlogue("claim1");
        assertTrue(storedAfter.contributionFeesClaimed, "Contribution fees should be marked as claimed");
        assertTrue(storedAfter.agencyFeesClaimed, "Agency fees should be marked as claimed");

        // Verify claimed sum is updated
        assertEq(hyperlogueCreator.getHyperloguePayoutSum("claim1"), amounts[0], "Claimed sum should be updated");
    }

    function test_claimFromHyperlogue_WithToAddress() public {
        // Create and setup hyperlogue
        Hyperlogue memory h = getDefaultHyperlogue0();
        createHyperlogue("claim2", h);

        vm.warp(h.submissionStartTime + 1);
        joinHyperlogueFrom(participant1, "claim2", h.participantFee * 2);
        joinHyperlogueFrom(participant2, "claim2", h.participantFee * 2);

        // Create merkle tree with participant2 as recipient
        address[] memory recipients = new address[](1);
        recipients[0] = participant2;

        uint256[] memory amounts = new uint256[](1);
        amounts[0] = 400 * 1e6;

        bytes32[] memory leaves = createPayoutLeaves(recipients, amounts);
        bytes32 root = getMerkleTreeRoot(leaves);

        // Post root
        vm.warp(h.submissionEndTime + 1);
        bytes32 rootDigest = hyperlogueCreator.getMerkleRootDigest("claim2", root);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), rootDigest);

        vm.prank(creator);
        hyperlogueCreator.postPayoutRoot("claim2", root, abi.encodePacked(r, s, v));

        // participant1 claims on behalf of participant2 using toAddress
        bytes32[] memory proof = getMerkleProof(leaves, leaves[0]);

        uint256 participant2BalanceBefore = usdc.balanceOf(participant2);

        vm.prank(participant1);
        hyperlogueCreator.claimFromHyperlogue("claim2", amounts[0], proof, participant2);

        uint256 participant2BalanceAfter = usdc.balanceOf(participant2);
        assertEq(
            participant2BalanceAfter - participant2BalanceBefore, amounts[0], "Participant2 should receive claimed amount"
        );
    }

    function test_claimFromHyperlogue_MultipleClaims() public {
        // Create hyperlogue
        Hyperlogue memory h = getDefaultHyperlogue0();
        createHyperlogue("claim3", h);

        vm.warp(h.submissionStartTime + 1);
        joinHyperlogueFrom(participant1, "claim3", h.participantFee * 2);
        joinHyperlogueFrom(participant2, "claim3", h.participantFee * 2);

        // Create merkle tree
        address[] memory recipients = new address[](2);
        recipients[0] = participant1;
        recipients[1] = participant2;

        uint256[] memory amounts = new uint256[](2);
        amounts[0] = 200 * 1e6;
        amounts[1] = 150 * 1e6;

        bytes32[] memory leaves = createPayoutLeaves(recipients, amounts);
        bytes32 root = getMerkleTreeRoot(leaves);

        // Post root
        vm.warp(h.submissionEndTime + 1);
        bytes32 rootDigest = hyperlogueCreator.getMerkleRootDigest("claim3", root);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), rootDigest);

        vm.prank(creator);
        hyperlogueCreator.postPayoutRoot("claim3", root, abi.encodePacked(r, s, v));

        // First claim - fees should be auto-claimed
        {
            uint256 p1Before = usdc.balanceOf(participant1);
            uint256 treasuryBefore = usdc.balanceOf(owner);
            uint256 creatorBefore = usdc.balanceOf(creator);
            Hyperlogue memory storedBefore = hyperlogueCreator.getHyperlogue("claim3");

            bytes32[] memory proof1 = getMerkleProof(leaves, leaves[0]);
            vm.prank(participant1);
            hyperlogueCreator.claimFromHyperlogue("claim3", amounts[0], proof1, address(0));

            // Verify participant1 received their payout
            assertEq(usdc.balanceOf(participant1) - p1Before, amounts[0], "Participant1 should receive claimed amount");

            // Verify fees were claimed on first claim
            assertEq(
                usdc.balanceOf(owner) - treasuryBefore,
                storedBefore.contributionFee,
                "Treasury should receive contribution fee"
            );
            assertEq(
                usdc.balanceOf(creator) - creatorBefore, storedBefore.agencyFee, "Creator should receive agency fee"
            );

            Hyperlogue memory stored = hyperlogueCreator.getHyperlogue("claim3");
            assertTrue(stored.contributionFeesClaimed, "Fees should be claimed after first claim");
            assertTrue(stored.agencyFeesClaimed, "Agency fees should be claimed after first claim");
        }

        // Second claim - fees should NOT be claimed again
        {
            uint256 p2Before = usdc.balanceOf(participant2);
            uint256 treasuryBefore = usdc.balanceOf(owner);
            uint256 creatorBefore = usdc.balanceOf(creator);

            bytes32[] memory proof2 = getMerkleProof(leaves, leaves[1]);
            vm.prank(participant2);
            hyperlogueCreator.claimFromHyperlogue("claim3", amounts[1], proof2, address(0));

            // Verify participant2 received their payout
            assertEq(usdc.balanceOf(participant2) - p2Before, amounts[1], "Participant2 should receive claimed amount");

            // Verify no additional fees were claimed
            assertEq(usdc.balanceOf(owner), treasuryBefore, "Treasury should not receive fees again");
            assertEq(usdc.balanceOf(creator), creatorBefore, "Creator should not receive fees again");
        }

        // Verify total claimed sum
        assertEq(
            hyperlogueCreator.getHyperloguePayoutSum("claim3"),
            amounts[0] + amounts[1],
            "Total claimed sum should be correct"
        );
    }

    // =========================================================================
    // Negative Tests - claimFromHyperlogue
    // =========================================================================

    function test_RevertWhen_claimFromHyperlogue_RootNotPosted() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        createHyperlogue("claim4", h);

        vm.warp(h.submissionStartTime + 1);
        joinHyperlogueFrom(participant1, "claim4", h.participantFee * 2);

        // Try to claim without posting root
        bytes32[] memory emptyProof = new bytes32[](0);

        vm.prank(participant1);
        vm.expectRevert(RootNotPosted.selector);
        hyperlogueCreator.claimFromHyperlogue("claim4", 100 * 1e6, emptyProof, address(0));
    }

    function test_RevertWhen_claimFromHyperlogue_InvalidProof() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        createHyperlogue("claim5", h);

        vm.warp(h.submissionStartTime + 1);
        joinHyperlogueFrom(participant1, "claim5", h.participantFee * 2);

        // Create merkle tree
        address[] memory recipients = new address[](1);
        recipients[0] = participant1;
        uint256[] memory amounts = new uint256[](1);
        amounts[0] = 200 * 1e6;

        bytes32[] memory leaves = createPayoutLeaves(recipients, amounts);
        bytes32 root = getMerkleTreeRoot(leaves);

        // Post root
        vm.warp(h.submissionEndTime + 1);
        bytes32 rootDigest = hyperlogueCreator.getMerkleRootDigest("claim5", root);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), rootDigest);

        vm.prank(creator);
        hyperlogueCreator.postPayoutRoot("claim5", root, abi.encodePacked(r, s, v));

        // Try to claim with invalid proof
        bytes32[] memory invalidProof = new bytes32[](1);
        invalidProof[0] = keccak256("invalid");

        vm.prank(participant1);
        vm.expectRevert(InvalidClaimProof.selector);
        hyperlogueCreator.claimFromHyperlogue("claim5", amounts[0], invalidProof, address(0));
    }

    function test_RevertWhen_claimFromHyperlogue_MinimumParticipantsNotReached() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        h.minimumParticipants = 5; // Require 5 participants
        createHyperlogue("claim6", h);

        vm.warp(h.submissionStartTime + 1);
        joinHyperlogueFrom(participant1, "claim6", h.participantFee * 2); // Only 1 participant

        // Create merkle tree
        address[] memory recipients = new address[](1);
        recipients[0] = participant1;
        uint256[] memory amounts = new uint256[](1);
        amounts[0] = 200 * 1e6;

        bytes32[] memory leaves = createPayoutLeaves(recipients, amounts);
        bytes32 root = getMerkleTreeRoot(leaves);

        // Post root
        vm.warp(h.submissionEndTime + 1);
        bytes32 rootDigest = hyperlogueCreator.getMerkleRootDigest("claim6", root);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), rootDigest);

        vm.prank(creator);
        hyperlogueCreator.postPayoutRoot("claim6", root, abi.encodePacked(r, s, v));

        // Try to claim
        bytes32[] memory proof = getMerkleProof(leaves, leaves[0]);

        vm.prank(participant1);
        vm.expectRevert(NotReachedMinimumParticipants.selector);
        hyperlogueCreator.claimFromHyperlogue("claim6", amounts[0], proof, address(0));
    }

    function test_RevertWhen_claimFromHyperlogue_AlreadyClaimed() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        createHyperlogue("claim7", h);

        vm.warp(h.submissionStartTime + 1);
        joinHyperlogueFrom(participant1, "claim7", h.participantFee * 2);

        // Create merkle tree
        address[] memory recipients = new address[](1);
        recipients[0] = participant1;
        uint256[] memory amounts = new uint256[](1);
        amounts[0] = 200 * 1e6;

        bytes32[] memory leaves = createPayoutLeaves(recipients, amounts);
        bytes32 root = getMerkleTreeRoot(leaves);

        // Post root
        vm.warp(h.submissionEndTime + 1);
        bytes32 rootDigest = hyperlogueCreator.getMerkleRootDigest("claim7", root);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), rootDigest);

        vm.prank(creator);
        hyperlogueCreator.postPayoutRoot("claim7", root, abi.encodePacked(r, s, v));

        // First claim
        bytes32[] memory proof = getMerkleProof(leaves, leaves[0]);
        vm.prank(participant1);
        hyperlogueCreator.claimFromHyperlogue("claim7", amounts[0], proof, address(0));

        // Try to claim again
        vm.prank(participant1);
        vm.expectRevert(AlreadyClaimedFromHyperlogue.selector);
        hyperlogueCreator.claimFromHyperlogue("claim7", amounts[0], proof, address(0));
    }

    function test_RevertWhen_claimFromHyperlogue_ExceedsTotalPayout() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        h.payoutAmount = 100 * 1e6; // Small payout
        h.participantFee = 0; // No participant fee so payout doesn't increase
        createHyperlogue("claim8", h);

        vm.warp(h.submissionStartTime + 1);
        joinHyperlogueFrom(participant1, "claim8", 0); // Join with 0 tokens

        // Get the actual payout amount after creation
        Hyperlogue memory stored = hyperlogueCreator.getHyperlogue("claim8");

        // Create merkle tree with amount exceeding actual payout
        address[] memory recipients = new address[](1);
        recipients[0] = participant1;
        uint256[] memory amounts = new uint256[](1);
        amounts[0] = stored.payoutAmount + 1; // Exceed by 1

        bytes32[] memory leaves = createPayoutLeaves(recipients, amounts);
        bytes32 root = getMerkleTreeRoot(leaves);

        // Post root
        vm.warp(h.submissionEndTime + 1);
        bytes32 rootDigest = hyperlogueCreator.getMerkleRootDigest("claim8", root);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), rootDigest);

        vm.prank(creator);
        hyperlogueCreator.postPayoutRoot("claim8", root, abi.encodePacked(r, s, v));

        // Try to claim
        bytes32[] memory proof = getMerkleProof(leaves, leaves[0]);

        vm.prank(participant1);
        vm.expectRevert(CannotClaimMoreThanTotalDeposit.selector);
        hyperlogueCreator.claimFromHyperlogue("claim8", amounts[0], proof, address(0));
    }

    function test_RevertWhen_claimFromHyperlogue_NotAParticipant() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        createHyperlogue("claim9", h);

        vm.warp(h.submissionStartTime + 1);
        joinHyperlogueFrom(participant1, "claim9", h.participantFee * 2);

        // Create merkle tree with participant2 who did NOT join
        address[] memory recipients = new address[](1);
        recipients[0] = participant2;
        uint256[] memory amounts = new uint256[](1);
        amounts[0] = 200 * 1e6;

        bytes32[] memory leaves = createPayoutLeaves(recipients, amounts);
        bytes32 root = getMerkleTreeRoot(leaves);

        // Post root
        vm.warp(h.submissionEndTime + 1);
        bytes32 rootDigest = hyperlogueCreator.getMerkleRootDigest("claim9", root);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), rootDigest);

        vm.prank(creator);
        hyperlogueCreator.postPayoutRoot("claim9", root, abi.encodePacked(r, s, v));

        // Try to claim as participant2 who never joined
        bytes32[] memory proof = getMerkleProof(leaves, leaves[0]);

        vm.prank(participant2);
        vm.expectRevert(NotAParticipant.selector);
        hyperlogueCreator.claimFromHyperlogue("claim9", amounts[0], proof, address(0));
    }

    function test_RevertWhen_claimFromHyperlogue_NotAParticipant_ViaToAddress() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        createHyperlogue("claim10", h);

        vm.warp(h.submissionStartTime + 1);
        joinHyperlogueFrom(participant1, "claim10", h.participantFee * 2);

        // Create merkle tree with participant2 (non-participant) as beneficiary
        address[] memory recipients = new address[](1);
        recipients[0] = participant2;
        uint256[] memory amounts = new uint256[](1);
        amounts[0] = 200 * 1e6;

        bytes32[] memory leaves = createPayoutLeaves(recipients, amounts);
        bytes32 root = getMerkleTreeRoot(leaves);

        // Post root
        vm.warp(h.submissionEndTime + 1);
        bytes32 rootDigest = hyperlogueCreator.getMerkleRootDigest("claim10", root);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), rootDigest);

        vm.prank(creator);
        hyperlogueCreator.postPayoutRoot("claim10", root, abi.encodePacked(r, s, v));

        // participant1 (valid participant) tries to claim to participant2 (non-participant) via toAddress
        bytes32[] memory proof = getMerkleProof(leaves, leaves[0]);

        vm.prank(participant1);
        vm.expectRevert(NotAParticipant.selector);
        hyperlogueCreator.claimFromHyperlogue("claim10", amounts[0], proof, participant2);
    }

    function test_RevertWhen_claimFromHyperlogue_UnfundedHyperlogue() public {
        // Create unfunded hyperlogue
        Hyperlogue memory h = Hyperlogue({
            hyperlogueType: HyperlogueType.Unfunded,
            creator: creator,
            payoutToken: address(0),
            payoutAmount: 0,
            submissionStartTime: uint48(block.timestamp + 100),
            submissionEndTime: uint48(block.timestamp + 1000),
            maxReleaseTimeByAgent: uint48(block.timestamp + 2000),
            participantFee: 0,
            minimumParticipants: 1,
            agencyFeePercentage: 0,
            agencyFee: 0,
            contributionFee: 0,
            contributionFeePercentage: 0,
            contributionFeesClaimed: false,
            agencyFeesClaimed: false,
            maxParticipants: 0,
            participantToken: address(0),
            rewardClaimDate: uint48(0)
        });

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("unfunded1", h, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        hyperlogueCreator.createHyperlogue{value: 0.001 ether}("unfunded1", signature, 0, deadline, h);

        // Try to claim from unfunded hyperlogue
        bytes32[] memory emptyProof = new bytes32[](0);

        vm.prank(participant1);
        vm.expectRevert(IncorrectHyperlogueType.selector);
        hyperlogueCreator.claimFromHyperlogue("unfunded1", 100, emptyProof, address(0));
    }

    // =========================================================================
    // Positive Tests - claimFeesFromHyperlogue
    // =========================================================================

    function test_claimFeesFromHyperlogue_Success() public {
        // Create hyperlogue with agency fee
        Hyperlogue memory h = getDefaultHyperlogue0();
        h.agencyFeePercentage = 300; // 3%
        createHyperlogue("fees1", h);

        vm.warp(h.submissionStartTime + 1);
        joinHyperlogueFrom(participant1, "fees1", h.participantFee * 2);

        // Create and post merkle root
        address[] memory recipients = new address[](1);
        recipients[0] = participant1;
        uint256[] memory amounts = new uint256[](1);
        amounts[0] = 100 * 1e6;

        bytes32[] memory leaves = createPayoutLeaves(recipients, amounts);
        bytes32 root = getMerkleTreeRoot(leaves);

        vm.warp(h.submissionEndTime + 1);
        bytes32 rootDigest = hyperlogueCreator.getMerkleRootDigest("fees1", root);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), rootDigest);

        vm.prank(creator);
        hyperlogueCreator.postPayoutRoot("fees1", root, abi.encodePacked(r, s, v));

        // Record balances
        Hyperlogue memory stored = hyperlogueCreator.getHyperlogue("fees1");
        uint256 treasuryBalanceBefore = usdc.balanceOf(owner);
        uint256 creatorBalanceBefore = usdc.balanceOf(creator);

        // Claim fees
        hyperlogueCreator.claimFeesFromHyperlogue("fees1");

        // Verify balances
        uint256 treasuryBalanceAfter = usdc.balanceOf(owner);
        uint256 creatorBalanceAfter = usdc.balanceOf(creator);

        assertEq(
            treasuryBalanceAfter - treasuryBalanceBefore,
            stored.contributionFee,
            "Treasury should receive contribution fee"
        );
        assertEq(creatorBalanceAfter - creatorBalanceBefore, stored.agencyFee, "Creator should receive agency fee");

        // Verify flags
        Hyperlogue memory storedAfter = hyperlogueCreator.getHyperlogue("fees1");
        assertTrue(storedAfter.contributionFeesClaimed, "Contribution fees should be marked as claimed");
        assertTrue(storedAfter.agencyFeesClaimed, "Agency fees should be marked as claimed");
    }

    // =========================================================================
    // Negative Tests - claimFeesFromHyperlogue
    // =========================================================================

    function test_RevertWhen_claimFeesFromHyperlogue_RootNotPosted() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        createHyperlogue("fees2", h);

        vm.warp(h.submissionStartTime + 1);
        joinHyperlogueFrom(participant1, "fees2", h.participantFee * 2);

        // Try to claim fees without posting root
        vm.expectRevert(RootNotPosted.selector);
        hyperlogueCreator.claimFeesFromHyperlogue("fees2");
    }

    function test_RevertWhen_claimFeesFromHyperlogue_MinimumParticipantsNotReached() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        h.minimumParticipants = 10;
        createHyperlogue("fees3", h);

        vm.warp(h.submissionStartTime + 1);
        joinHyperlogueFrom(participant1, "fees3", h.participantFee * 2);

        // Post root
        bytes32 root = keccak256("root");
        vm.warp(h.submissionEndTime + 1);
        bytes32 rootDigest = hyperlogueCreator.getMerkleRootDigest("fees3", root);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), rootDigest);

        vm.prank(creator);
        hyperlogueCreator.postPayoutRoot("fees3", root, abi.encodePacked(r, s, v));

        // Try to claim fees
        vm.expectRevert(NotReachedMinimumParticipants.selector);
        hyperlogueCreator.claimFeesFromHyperlogue("fees3");
    }

    function test_RevertWhen_claimFeesFromHyperlogue_AlreadyClaimed() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        createHyperlogue("fees4", h);

        vm.warp(h.submissionStartTime + 1);
        joinHyperlogueFrom(participant1, "fees4", h.participantFee * 2);

        // Post root
        bytes32 root = keccak256("root");
        vm.warp(h.submissionEndTime + 1);
        bytes32 rootDigest = hyperlogueCreator.getMerkleRootDigest("fees4", root);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), rootDigest);

        vm.prank(creator);
        hyperlogueCreator.postPayoutRoot("fees4", root, abi.encodePacked(r, s, v));

        // First claim
        hyperlogueCreator.claimFeesFromHyperlogue("fees4");

        // Try to claim again
        vm.expectRevert(FeesAlreadyClaimed.selector);
        hyperlogueCreator.claimFeesFromHyperlogue("fees4");
    }

    function test_RevertWhen_claimFeesFromHyperlogue_UnfundedHyperlogue() public {
        // Create unfunded hyperlogue
        Hyperlogue memory h = Hyperlogue({
            hyperlogueType: HyperlogueType.Unfunded,
            creator: creator,
            payoutToken: address(0),
            payoutAmount: 0,
            submissionStartTime: uint48(block.timestamp + 100),
            submissionEndTime: uint48(block.timestamp + 1000),
            maxReleaseTimeByAgent: uint48(block.timestamp + 2000),
            participantFee: 0,
            minimumParticipants: 1,
            agencyFeePercentage: 0,
            agencyFee: 0,
            contributionFee: 0,
            contributionFeePercentage: 0,
            contributionFeesClaimed: false,
            agencyFeesClaimed: false,
            maxParticipants: 0,
            participantToken: address(0),
            rewardClaimDate: uint48(0)
        });

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("unfunded2", h, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        hyperlogueCreator.createHyperlogue{value: 0.001 ether}("unfunded2", signature, 0, deadline, h);

        // Try to claim fees from unfunded hyperlogue
        vm.expectRevert(IncorrectHyperlogueType.selector);
        hyperlogueCreator.claimFeesFromHyperlogue("unfunded2");
    }

    // -------------------------------------------------------------------------
    // Tests for increaseCreatorContribution
    // -------------------------------------------------------------------------

    function test_increaseCreatorContribution_Success() public {
        // Create hyperlogue
        Hyperlogue memory h = getDefaultHyperlogue0();
        createHyperlogue("increase1", h);

        // Record initial state
        Hyperlogue memory hyperlogueBefore = hyperlogueCreator.getHyperlogue("increase1");
        uint256 creatorBalanceBefore = usdc.balanceOf(creator);
        uint256 contractBalanceBefore = usdc.balanceOf(address(hyperlogueCreator));
        uint256 creatorAmountSentBefore = hyperlogueCreator.getHyperlogueAmountPaid("increase1", creator);

        // Calculate additional contribution
        uint256 additionalAmount = 500 * 1e6; // 500 USDC to add to prize pool
        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 expectedFee = (additionalAmount * feePercentage) / PERCENTAGE_BASE;
        uint256 tokensToSend = additionalAmount + expectedFee;

        // Increase contribution before submission end
        vm.warp(h.submissionStartTime - 10);
        vm.prank(creator);
        hyperlogueCreator.increaseCreatorContribution{value: 0.00002 ether}("increase1", additionalAmount, tokensToSend);

        // Verify state changes
        Hyperlogue memory hyperlogueAfter = hyperlogueCreator.getHyperlogue("increase1");

        assertEq(
            hyperlogueAfter.payoutAmount,
            hyperlogueBefore.payoutAmount + additionalAmount,
            "Payout amount should increase by net amount"
        );

        assertEq(
            hyperlogueAfter.contributionFee,
            hyperlogueBefore.contributionFee + expectedFee,
            "Contribution fee should increase"
        );

        assertEq(
            hyperlogueCreator.getHyperlogueAmountPaid("increase1", creator),
            creatorAmountSentBefore + tokensToSend,
            "Creator amount sent should increase"
        );

        assertEq(usdc.balanceOf(creator), creatorBalanceBefore - tokensToSend, "Creator balance should decrease");

        assertEq(
            usdc.balanceOf(address(hyperlogueCreator)),
            contractBalanceBefore + tokensToSend,
            "Contract balance should increase"
        );
    }

    function test_increaseCreatorContribution_MultipleIncreases() public {
        // Create hyperlogue
        Hyperlogue memory h = getDefaultHyperlogue0();
        createHyperlogue("increase2", h);

        Hyperlogue memory initialHyperlogue = hyperlogueCreator.getHyperlogue("increase2");
        uint256 initialPayoutAmount = initialHyperlogue.payoutAmount;
        uint256 initialContributionFee = initialHyperlogue.contributionFee;

        vm.warp(h.submissionStartTime - 10);

        // First increase
        uint256 firstIncrease = 200 * 1e6;
        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 firstFee = (firstIncrease * feePercentage) / PERCENTAGE_BASE;
        vm.prank(creator);
        hyperlogueCreator.increaseCreatorContribution{value: 0.00002 ether}(
            "increase2", firstIncrease, firstIncrease + firstFee
        );

        // Second increase
        uint256 secondIncrease = 300 * 1e6;
        uint256 secondFee = (secondIncrease * feePercentage) / PERCENTAGE_BASE;
        vm.prank(creator);
        hyperlogueCreator.increaseCreatorContribution{value: 0.00002 ether}(
            "increase2", secondIncrease, secondIncrease + secondFee
        );

        // Verify cumulative changes
        Hyperlogue memory finalHyperlogue = hyperlogueCreator.getHyperlogue("increase2");

        assertEq(
            finalHyperlogue.payoutAmount,
            initialPayoutAmount + firstIncrease + secondIncrease,
            "Payout should reflect both increases"
        );

        assertEq(
            finalHyperlogue.contributionFee,
            initialContributionFee + firstFee + secondFee,
            "Fees should reflect both increases"
        );
    }

    function test_increaseCreatorContribution_EmitsEvent() public {
        // Create hyperlogue
        Hyperlogue memory h = getDefaultHyperlogue0();
        createHyperlogue("increase3", h);

        uint256 additionalAmount = 500 * 1e6;
        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 expectedFee = (additionalAmount * feePercentage) / PERCENTAGE_BASE;
        uint256 tokensToSend = additionalAmount + expectedFee;

        uint256 expectedTotalContribution =
            hyperlogueCreator.getHyperlogueAmountPaid("increase3", creator) + tokensToSend;
        uint256 expectedNewPayoutAmount = hyperlogueCreator.getHyperlogue("increase3").payoutAmount + additionalAmount;

        vm.warp(h.submissionStartTime - 10);

        vm.expectEmit(true, true, false, true);
        emit CreatorContributionIncreased(
            "increase3", creator, tokensToSend, expectedTotalContribution, expectedNewPayoutAmount
        );

        vm.prank(creator);
        hyperlogueCreator.increaseCreatorContribution{value: 0.00002 ether}("increase3", additionalAmount, tokensToSend);
    }

    function test_increaseCreatorContribution_RefundWorksCorrectly() public {
        // Create hyperlogue with min participants = 2
        Hyperlogue memory h = getDefaultHyperlogue0();
        h.minimumParticipants = 2;
        createHyperlogue("increase4", h);

        // Increase contribution
        uint256 additionalAmount = 500 * 1e6;
        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 expectedFee = (additionalAmount * feePercentage) / PERCENTAGE_BASE;
        uint256 tokensToSend = additionalAmount + expectedFee;

        vm.warp(h.submissionStartTime - 10);
        vm.prank(creator);
        hyperlogueCreator.increaseCreatorContribution{value: 0.00002 ether}("increase4", additionalAmount, tokensToSend);

        uint256 totalCreatorContribution = hyperlogueCreator.getHyperlogueAmountPaid("increase4", creator);

        // Only 1 participant joins (below minimum)
        vm.warp(h.submissionStartTime + 1);
        joinHyperlogueFrom(participant1, "increase4", h.participantFee * 2);

        // Refund after submission end
        vm.warp(h.submissionEndTime + 1);

        uint256 creatorBalanceBefore = usdc.balanceOf(creator);
        hyperlogueCreator.refundHyperlogue("increase4", 0, 10, true);

        // Creator should get back ALL contributions including the increase
        assertEq(
            usdc.balanceOf(creator),
            creatorBalanceBefore + totalCreatorContribution,
            "Creator should be refunded all contributions"
        );
    }

    function test_increaseCreatorContribution_IncreasesClaimableAmount() public {
        // Create hyperlogue
        Hyperlogue memory h = getDefaultHyperlogue0();
        createHyperlogue("increase5", h);

        // Increase contribution
        uint256 additionalAmount = 500 * 1e6;
        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 expectedFee = (additionalAmount * feePercentage) / PERCENTAGE_BASE;
        uint256 tokensToSend = additionalAmount + expectedFee;

        vm.warp(h.submissionStartTime - 10);
        vm.prank(creator);
        hyperlogueCreator.increaseCreatorContribution{value: 0.00002 ether}(
            "increase5", additionalAmount, additionalAmount + expectedFee
        );

        // Join with participants
        vm.warp(h.submissionStartTime + 1);
        joinHyperlogueFrom(participant1, "increase5", h.participantFee * 2);

        // Create merkle tree - claim partial amount (not entire payout)
        address[] memory recipients = new address[](1);
        recipients[0] = participant1;

        uint256[] memory amounts = new uint256[](1);
        amounts[0] = 1200 * 1e6; // Claim 1200 USDC (less than total payout)

        bytes32[] memory leaves = createPayoutLeaves(recipients, amounts);
        bytes32 root = getMerkleTreeRoot(leaves);

        // Post root
        vm.warp(h.submissionEndTime + 1);
        bytes32 rootDigest = hyperlogueCreator.getMerkleRootDigest("increase5", root);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), rootDigest);

        vm.prank(creator);
        hyperlogueCreator.postPayoutRoot("increase5", root, abi.encodePacked(r, s, v));

        // Claim
        uint256 participant1BalanceBefore = usdc.balanceOf(participant1);
        bytes32[] memory proof = getMerkleProof(leaves, leaves[0]);

        vm.prank(participant1);
        hyperlogueCreator.claimFromHyperlogue("increase5", amounts[0], proof, address(0));

        // Verify participant received the claimed amount
        assertEq(
            usdc.balanceOf(participant1),
            participant1BalanceBefore + amounts[0],
            "Participant should receive claimed amount from increased payout"
        );

        // Verify the payout was indeed increased
        uint256 finalPayoutAmount = hyperlogueCreator.getHyperlogue("increase5").payoutAmount;
        assertGt(finalPayoutAmount, initialDeposit1, "Payout should be greater than initial");
    }

    function test_increaseCreatorContribution_BeforeSubmissionStart() public {
        // Create hyperlogue
        Hyperlogue memory h = getDefaultHyperlogue0();
        createHyperlogue("increase6", h);

        uint256 additionalAmount = 500 * 1e6;
        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 expectedFee = (additionalAmount * feePercentage) / PERCENTAGE_BASE;
        uint256 tokensToSend = additionalAmount + expectedFee;

        // Increase before submission start (should work)
        vm.warp(h.submissionStartTime - 50);
        vm.prank(creator);
        hyperlogueCreator.increaseCreatorContribution{value: 0.00002 ether}("increase6", additionalAmount, tokensToSend);

        Hyperlogue memory hyperlogueAfter = hyperlogueCreator.getHyperlogue("increase6");
        assertGt(hyperlogueAfter.payoutAmount, initialDeposit1, "Payout should have increased");
    }

    function test_increaseCreatorContribution_DuringSubmissionPeriod() public {
        // Create hyperlogue
        Hyperlogue memory h = getDefaultHyperlogue0();
        createHyperlogue("increase7", h);

        uint256 additionalAmount = 500 * 1e6;
        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 expectedFee = (additionalAmount * feePercentage) / PERCENTAGE_BASE;
        uint256 tokensToSend = additionalAmount + expectedFee;

        // Increase during submission period (should work)
        vm.warp(h.submissionStartTime + 100);
        vm.prank(creator);
        hyperlogueCreator.increaseCreatorContribution{value: 0.00002 ether}("increase7", additionalAmount, tokensToSend);

        Hyperlogue memory hyperlogueAfter = hyperlogueCreator.getHyperlogue("increase7");
        assertGt(hyperlogueAfter.payoutAmount, initialDeposit1, "Payout should have increased");
    }

    function test_RevertWhen_increaseCreatorContribution_NonCreator() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        createHyperlogue("increase8", h);

        uint256 additionalAmount = 500 * 1e6;
        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 expectedFee = (additionalAmount * feePercentage) / PERCENTAGE_BASE;
        uint256 tokensToSend = additionalAmount + expectedFee;

        vm.warp(h.submissionStartTime - 10);
        vm.prank(participant1);
        vm.expectRevert(SenderNotHyperlogueCreator.selector);
        hyperlogueCreator.increaseCreatorContribution{value: 0.00002 ether}("increase8", additionalAmount, tokensToSend);
    }

    function test_RevertWhen_increaseCreatorContribution_AfterSubmissionEnd() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        createHyperlogue("increase9", h);

        uint256 additionalAmount = 500 * 1e6;
        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 expectedFee = (additionalAmount * feePercentage) / PERCENTAGE_BASE;
        uint256 tokensToSend = additionalAmount + expectedFee;

        vm.warp(h.submissionEndTime); // At submission end time
        vm.prank(creator);
        vm.expectRevert(CannotIncreaseCreatorContributionAfterSubmissionEndTime.selector);
        hyperlogueCreator.increaseCreatorContribution{value: 0.00002 ether}("increase9", additionalAmount, tokensToSend);
    }

    function test_RevertWhen_increaseCreatorContribution_RejectedHyperlogue() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        createHyperlogue("increase11", h);

        // Reject the hyperlogue
        vm.prank(owner);
        hyperlogueCreator.rejectHyperlogue("increase11");

        uint256 additionalAmount = 500 * 1e6;
        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 expectedFee = (additionalAmount * feePercentage) / PERCENTAGE_BASE;
        uint256 tokensToSend = additionalAmount + expectedFee;

        vm.warp(h.submissionStartTime - 10);
        vm.prank(creator);
        vm.expectRevert(HLAlreadyRejected.selector);
        hyperlogueCreator.increaseCreatorContribution{value: 0.00002 ether}(
            "increase11", additionalAmount, tokensToSend
        );
    }

    function test_RevertWhen_increaseCreatorContribution_NonExistentHyperlogue() public {
        uint256 additionalAmount = 500 * 1e6;
        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 expectedFee = (additionalAmount * feePercentage) / PERCENTAGE_BASE;
        uint256 tokensToSend = additionalAmount + expectedFee;

        vm.prank(creator);
        vm.expectRevert(HyperlogueNotExists.selector);
        hyperlogueCreator.increaseCreatorContribution{value: 0.00002 ether}(
            "nonexistent", additionalAmount, tokensToSend
        );
    }

    function test_RevertWhen_increaseCreatorContribution_InsufficientTokens() public {
        Hyperlogue memory h = getDefaultHyperlogue0();
        createHyperlogue("increase12", h);

        uint256 additionalAmount = 500 * 1e6;
        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 expectedFee = (additionalAmount * feePercentage) / PERCENTAGE_BASE;
        uint256 tokensToSend = additionalAmount + expectedFee - 1; // Send 1 less than required

        vm.warp(h.submissionStartTime - 10);
        vm.prank(creator);
        vm.expectRevert(SafeERC20WithTaxCheck.SafeERC20WithTaxCheck_MinimumAmountNotMet.selector);
        hyperlogueCreator.increaseCreatorContribution{value: 0.00002 ether}(
            "increase12", additionalAmount, tokensToSend
        );
    }

    function test_RevertWhen_increaseCreatorContribution_UnfundedHyperlogue() public {
        // Create unfunded hyperlogue
        Hyperlogue memory h = Hyperlogue({
            hyperlogueType: HyperlogueType.Unfunded,
            creator: creator,
            payoutToken: address(0),
            payoutAmount: 0,
            submissionStartTime: uint48(block.timestamp + 100),
            submissionEndTime: uint48(block.timestamp + 1000),
            maxReleaseTimeByAgent: uint48(block.timestamp + 2000),
            participantFee: 0,
            minimumParticipants: 1,
            agencyFeePercentage: 0,
            agencyFee: 0,
            contributionFee: 0,
            contributionFeePercentage: 0,
            contributionFeesClaimed: false,
            agencyFeesClaimed: false,
            maxParticipants: 0,
            participantToken: address(0),
            rewardClaimDate: uint48(0)
        });

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("unfunded3", h, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        hyperlogueCreator.createHyperlogue{value: 0.001 ether}("unfunded3", signature, 0, deadline, h);

        uint256 additionalAmount = 500 * 1e6;
        uint256 tokensToSend = additionalAmount;

        vm.warp(h.submissionStartTime - 10);
        vm.prank(creator);
        vm.expectRevert(IncorrectHyperlogueType.selector);
        hyperlogueCreator.increaseCreatorContribution{value: 0.00002 ether}("unfunded3", additionalAmount, tokensToSend);
    }

    function test_increaseCreatorContribution_FeesClaimedCorrectly() public {
        // Create hyperlogue
        Hyperlogue memory h = getDefaultHyperlogue0();
        createHyperlogue("increase13", h);

        // Calculate expected fees from initial creation
        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        uint256 expectedInitialFee = (initialDeposit1 * feePercentage) / PERCENTAGE_BASE;

        // Verify initial state
        assertEq(
            hyperlogueCreator.getHyperlogue("increase13").contributionFee,
            expectedInitialFee,
            "Initial creation fee should match expected"
        );

        // Increase contribution
        uint256 additionalAmount = 500 * 1e6;
        uint256 expectedIncreaseFee = (additionalAmount * feePercentage) / PERCENTAGE_BASE;

        vm.warp(h.submissionStartTime - 10);
        vm.prank(creator);
        hyperlogueCreator.increaseCreatorContribution{value: 0.00002 ether}(
            "increase13", additionalAmount, additionalAmount + expectedIncreaseFee
        );

        // Verify fees after increase
        uint256 expectedCreatorFees = expectedInitialFee + expectedIncreaseFee;
        assertEq(
            hyperlogueCreator.getHyperlogue("increase13").contributionFee,
            expectedCreatorFees,
            "Fees should include initial + increase"
        );

        // Join with participant (they send exactly the required amount)
        vm.warp(h.submissionStartTime + 1);
        uint256 participantMinFee = (h.participantFee * feePercentage) / PERCENTAGE_BASE;
        uint256 participantTotalToSend = h.participantFee + participantMinFee;
        joinHyperlogueFrom(participant1, "increase13", participantTotalToSend);

        // Calculate actual participant fee (using the fee calculation formula)
        uint256 actualParticipantFee =
            (participantTotalToSend * participantMinFee) / (h.participantFee + participantMinFee);
        uint256 expectedTotalFees = expectedCreatorFees + actualParticipantFee;

        // Verify total fees
        assertEq(
            hyperlogueCreator.getHyperlogue("increase13").contributionFee,
            expectedTotalFees,
            "Total fees should include all contributions"
        );

        // Post root
        address[] memory recipients = new address[](1);
        recipients[0] = participant1;
        uint256[] memory amounts = new uint256[](1);
        amounts[0] = 100 * 1e6;

        bytes32[] memory leaves = createPayoutLeaves(recipients, amounts);
        bytes32 root = getMerkleTreeRoot(leaves);

        vm.warp(h.submissionEndTime + 1);
        bytes32 rootDigest = hyperlogueCreator.getMerkleRootDigest("increase13", root);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), rootDigest);

        vm.prank(creator);
        hyperlogueCreator.postPayoutRoot("increase13", root, abi.encodePacked(r, s, v));

        // Claim fees and verify
        uint256 treasuryBefore = usdc.balanceOf(owner);
        hyperlogueCreator.claimFeesFromHyperlogue("increase13");

        // Verify exact amounts transferred
        assertEq(usdc.balanceOf(owner) - treasuryBefore, expectedTotalFees, "Treasury should receive exact total fees");

        // Verify final state
        Hyperlogue memory finalHL = hyperlogueCreator.getHyperlogue("increase13");
        assertTrue(finalHL.contributionFeesClaimed, "Contribution fees should be claimed");
        assertTrue(finalHL.agencyFeesClaimed, "Agency fees should be claimed");
        assertEq(finalHL.contributionFee, expectedTotalFees, "Final fee should match expected");
    }

    // -------------------------------------------------------------------------
    // Depositor != Creator: Accounting Tests
    // -------------------------------------------------------------------------

    /// @notice When a depositor (msg.sender) differs from hyperlogue.creator,
    ///         amountSent should be recorded under the creator address
    function test_depositorDifferentFromCreator_amountSentRecordedUnderCreator() public {
        address depositor = address(uint160(uint256(keccak256("Depositor"))));
        vm.deal(depositor, 1 ether);
        usdc.transfer(depositor, 500_000 * 1e6);
        vm.prank(depositor);
        usdc.approve(address(hyperlogueCreator), 500_000 * 1e6);

        Hyperlogue memory h = getDefaultHyperlogue0();
        // h.creator is already set to `creator` (address(2))

        bytes memory signature;
        uint256 tokensToSend;
        uint256 deadline = block.timestamp + 1000;

        {
            bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("dep_test1", h, deadline);
            (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
            signature = abi.encodePacked(r, s, v);
        }

        {
            (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
            uint256 expectedFee = (h.payoutAmount * feePercentage) / PERCENTAGE_BASE;
            tokensToSend = h.payoutAmount + expectedFee;
        }

        (uint96 gasFee,,) = hyperlogueCreator.getInitiatorPlatformFee();
        vm.prank(depositor);
        hyperlogueCreator.createHyperlogue{value: gasFee}("dep_test1", signature, tokensToSend, deadline, h);

        // amountSent should be recorded under creator, not depositor
        uint256 creatorAmountSent = hyperlogueCreator.getHyperlogueAmountPaid("dep_test1", creator);
        uint256 depositorAmountSent = hyperlogueCreator.getHyperlogueAmountPaid("dep_test1", depositor);

        assertEq(creatorAmountSent, tokensToSend, "amountSent should be recorded under creator");
        assertEq(depositorAmountSent, 0, "amountSent should NOT be recorded under depositor");
    }

    /// @notice When depositor != creator, refunds should go to the creator
    function test_depositorDifferentFromCreator_refundGoesToCreator() public {
        address depositor = address(uint160(uint256(keccak256("Depositor"))));
        vm.deal(depositor, 1 ether);
        usdc.transfer(depositor, 500_000 * 1e6);
        vm.prank(depositor);
        usdc.approve(address(hyperlogueCreator), 500_000 * 1e6);

        Hyperlogue memory h = getDefaultHyperlogue0();
        h.minimumParticipants = 3; // ensure refund scenario (fewer than min join)

        bytes memory signature;
        uint256 tokensToSend;
        uint256 deadline = block.timestamp + 1000;

        {
            bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("dep_refund1", h, deadline);
            (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
            signature = abi.encodePacked(r, s, v);
        }

        (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
        {
            uint256 expectedFee = (h.payoutAmount * feePercentage) / PERCENTAGE_BASE;
            tokensToSend = h.payoutAmount + expectedFee;
        }

        (uint96 gasFee,,) = hyperlogueCreator.getInitiatorPlatformFee();
        vm.prank(depositor);
        hyperlogueCreator.createHyperlogue{value: gasFee}("dep_refund1", signature, tokensToSend, deadline, h);

        // Only 1 participant joins (below minimum of 3)
        uint256 participantTokensToSend;
        {
            uint256 minContributionFee = (h.participantFee * feePercentage) / PERCENTAGE_BASE;
            participantTokensToSend = h.participantFee + minContributionFee;
        }
        vm.warp(h.submissionStartTime + 1);
        joinHyperlogueFrom(participant1, "dep_refund1", participantTokensToSend);

        // Warp past submission end time
        vm.warp(h.submissionEndTime + 1);

        uint256 creatorBalanceBefore = usdc.balanceOf(creator);
        uint256 depositorBalanceBefore = usdc.balanceOf(depositor);

        // Refund
        hyperlogueCreator.refundHyperlogue("dep_refund1", 0, 10, true);

        // Creator should receive the refund, not the depositor
        assertGt(usdc.balanceOf(creator) - creatorBalanceBefore, 0, "Creator should receive refund");
        assertEq(usdc.balanceOf(depositor), depositorBalanceBefore, "Depositor should NOT receive refund");
    }

    /// @notice When depositor != creator, fee claims should work correctly
    function test_depositorDifferentFromCreator_feeClaimWorksCorrectly() public {
        address depositor = address(uint160(uint256(keccak256("Depositor"))));
        vm.deal(depositor, 1 ether);
        usdc.transfer(depositor, 500_000 * 1e6);
        vm.prank(depositor);
        usdc.approve(address(hyperlogueCreator), 500_000 * 1e6);

        Hyperlogue memory h = getDefaultHyperlogue0();
        h.agencyFeePercentage = 500; // 5%

        bytes memory signature;
        uint256 tokensToSend;
        uint256 deadline = block.timestamp + 1000;

        {
            bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("dep_claim1", h, deadline);
            (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
            signature = abi.encodePacked(r, s, v);
        }

        {
            (uint32 feePercentage,) = hyperlogueCreator.getContributionFeePercentage();
            uint256 expectedFee = (h.payoutAmount * feePercentage) / PERCENTAGE_BASE;
            tokensToSend = h.payoutAmount + expectedFee;
        }

        (uint96 gasFee,,) = hyperlogueCreator.getInitiatorPlatformFee();
        vm.prank(depositor);
        hyperlogueCreator.createHyperlogue{value: gasFee}("dep_claim1", signature, tokensToSend, deadline, h);

        // Participants join
        vm.warp(h.submissionStartTime + 1);
        joinHyperlogueFrom(participant1, "dep_claim1", h.participantFee * 2);
        joinHyperlogueFrom(participant2, "dep_claim1", h.participantFee * 2);

        // Create merkle tree and post payout root
        address[] memory recipients = new address[](2);
        recipients[0] = participant1;
        recipients[1] = participant2;
        uint256[] memory amounts = new uint256[](2);
        amounts[0] = 500 * 1e6;
        amounts[1] = 300 * 1e6;

        bytes32[] memory leaves = createPayoutLeaves(recipients, amounts);
        bytes32 root = getMerkleTreeRoot(leaves);

        vm.warp(h.submissionEndTime + 1);
        bytes32 rootDigest = hyperlogueCreator.getMerkleRootDigest("dep_claim1", root);
        {
            (uint8 v2, bytes32 r2, bytes32 s2) = vm.sign(uint256(signerPrivateKey), rootDigest);
            vm.prank(creator);
            hyperlogueCreator.postPayoutRoot("dep_claim1", root, abi.encodePacked(r2, s2, v2));
        }

        // Record balances before claim
        Hyperlogue memory storedBefore = hyperlogueCreator.getHyperlogue("dep_claim1");
        uint256 treasuryBefore = usdc.balanceOf(owner);
        uint256 creatorBefore = usdc.balanceOf(creator);

        // Participant claims — this triggers fee distribution
        bytes32[] memory proof = getMerkleProof(leaves, leaves[0]);
        vm.prank(participant1);
        hyperlogueCreator.claimFromHyperlogue("dep_claim1", amounts[0], proof, address(0));

        // Verify fees were calculated correctly (non-zero)
        assertGt(storedBefore.contributionFee, 0, "Contribution fee should be non-zero");
        assertEq(
            usdc.balanceOf(owner) - treasuryBefore,
            storedBefore.contributionFee,
            "Treasury should receive contribution fee"
        );
        assertEq(
            usdc.balanceOf(creator) - creatorBefore,
            storedBefore.agencyFee,
            "Creator should receive agency fee"
        );

        Hyperlogue memory storedAfter = hyperlogueCreator.getHyperlogue("dep_claim1");
        assertTrue(storedAfter.contributionFeesClaimed, "Contribution fees should be marked as claimed");
        assertTrue(storedAfter.agencyFeesClaimed, "Agency fees should be marked as claimed");
    }
}
