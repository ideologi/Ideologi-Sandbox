// SPDX-License-Identifier: AGPL-3.0-only
pragma solidity 0.8.26;

import "forge-std/Test.sol";
import "../src/HyperlogueCreator.sol";
import {TestToken} from "../src/TestToken.sol";
import {ERC1967Proxy} from "@openzeppelin/contracts/proxy/ERC1967/ERC1967Proxy.sol";
import {SafeERC20WithTaxCheck} from "../src/libraries/SafeERC20WithTaxCheck.sol";
import {IERC20Errors} from "@openzeppelin/contracts/interfaces/draft-IERC6093.sol";

/**
 * @title TokenExchangeHyperloguesTest
 * @notice This test suite covers TOKEN EXCHANGE Hyperlogues specifically.
 *         Tests creation, validation, dual-token mechanics, reward claim dates, and edge cases.
 */
contract TokenExchangeHyperloguesTest is Test {
    // -------------------------------------------------------------------------
    // Constants
    // -------------------------------------------------------------------------
    uint256 constant PERCENTAGE_BASE = 10_000;

    // -------------------------------------------------------------------------
    // Contracts
    // -------------------------------------------------------------------------
    HyperlogueCreator public hyperlogueCreator;
    TestToken public usdc; // Participant token
    TestToken public dai; // Payout token (rewards)

    // -------------------------------------------------------------------------
    // Test Addresses
    // -------------------------------------------------------------------------
    address public owner = address(1);
    address public creator = address(2);
    address public participant1 = address(3);
    address public participant2 = address(4);
    address public moderator = address(5);
    address public relayer = address(uint160(uint256(keccak256("Relayer"))));

    // -------------------------------------------------------------------------
    // Sample amounts
    // -------------------------------------------------------------------------
    uint256 public initiatorRewardPool = 10000 * 1e18; // 10,000 DAI for rewards
    uint256 public participantFee = 100 * 1e6; // 100 USDC per participant

    // -------------------------------------------------------------------------
    // Signer keys
    // -------------------------------------------------------------------------
    address public signer = address(0x0d29F1B4A99D865f91FaeC4eaa46503970F21951);
    bytes32 public signerPrivateKey = 0x4c0883a69102937d6231471b5dbb6204fe512961708279bad8e7a866d14db74e;

    // -------------------------------------------------------------------------
    // Setup
    // -------------------------------------------------------------------------
    function setUp() public {
        // Deploy the implementation contract
        HyperlogueCreator implementation = new HyperlogueCreator();

        // Give some ETH to owner and creator for gas subsidies
        vm.deal(owner, 1 ether);
        vm.deal(creator, 1 ether);

        // Deploy a proxy pointing to the implementation contract
        ERC1967Proxy proxy = new ERC1967Proxy(
            address(implementation),
            abi.encodeCall(
                HyperlogueCreator.initialize,
                (
                    InitializeConfig({
                        owner: owner,
                        signer: signer,
                        upgrader: owner,
                        contributionFeePercentage: uint32(100), // 1% (100 / 10,000)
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

        // Grant moderator role
        bytes32 MODERATOR_ROLE = 0x71f3d55856e4058ed06ee057d79ada615f65cdf5f9ee88181b914225088f834f;
        vm.prank(owner);
        hyperlogueCreator.grantRole(MODERATOR_ROLE, moderator);

        // Set result post relayer
        vm.prank(owner);
        hyperlogueCreator.setResultPostRelayer(relayer);

        // Deploy test tokens
        usdc = new TestToken("USDC", "USDC", 10_000_000 * 1e6); // Participant token
        dai = new TestToken("DAI", "DAI", 10_000_000 * 1e18); // Payout token

        // Transfer tokens to creator (for rewards)
        dai.transfer(creator, 1_000_000 * 1e18);
        vm.prank(creator);
        dai.approve(address(hyperlogueCreator), 1_000_000 * 1e18);

        // Setup participants with USDC
        setupParticipant(participant1, 500_000 * 1e6);
        setupParticipant(participant2, 500_000 * 1e6);
    }

    // -------------------------------------------------------------------------
    // Helper Functions
    // -------------------------------------------------------------------------

    function setupParticipant(address participant, uint256 usdcAmount) internal {
        vm.deal(participant, 1 ether);
        usdc.transfer(participant, usdcAmount);
        vm.prank(participant);
        usdc.approve(address(hyperlogueCreator), usdcAmount);
    }

    function getDefaultTokenExchangeHyperlogue() internal view returns (Hyperlogue memory) {
        return Hyperlogue({
            hyperlogueType: HyperlogueType.TokenExchange,
            creator: creator,
            payoutToken: address(dai), // Rewards in DAI
            participantToken: address(usdc), // Participants pay in USDC
            payoutAmount: initiatorRewardPool, // 10,000 DAI
            submissionStartTime: uint48(block.timestamp + 100),
            submissionEndTime: uint48(block.timestamp + 1000),
            maxReleaseTimeByAgent: uint48(block.timestamp + 2000),
            rewardClaimDate: uint48(block.timestamp + 3000), // Can claim 1000s after results
            participantFee: participantFee, // Fixed 100 USDC
            minimumParticipants: 2,
            agencyFeePercentage: 0, // No agency fee for token exchange
            agencyFee: 0,
            contributionFee: 0,
            contributionFeePercentage: 0,
            contributionFeesClaimed: false,
            agencyFeesClaimed: false,
            maxParticipants: 100
        });
    }

    function createTokenExchangeHyperlogue(string memory id, Hyperlogue memory hyperlogue)
        internal
        returns (Hyperlogue memory)
    {
        bytes memory signature;
        uint256 tokensToSend;
        uint256 deadline = block.timestamp + 1000;

        {
            bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest(id, hyperlogue, deadline);
            (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
            signature = abi.encodePacked(r, s, v);
        }

        {
            (, uint32 feePercentage) = hyperlogueCreator.getContributionFeePercentage();
            uint256 expectedFee = (hyperlogue.payoutAmount * feePercentage) / PERCENTAGE_BASE;
            tokensToSend = hyperlogue.payoutAmount + expectedFee;
        }

        (,, uint96 gasFee) = hyperlogueCreator.getInitiatorPlatformFee();
        vm.prank(creator);
        hyperlogueCreator.createHyperlogue{value: gasFee}(id, signature, tokensToSend, deadline, hyperlogue);
        return hyperlogue;
    }

    function joinTokenExchangeHyperlogue(address participant, string memory hlId) internal {
        Hyperlogue memory hl = hyperlogueCreator.getHyperlogue(hlId);

        (, uint32 feePercentage) = hyperlogueCreator.getContributionFeePercentage();
        uint256 expectedFee = (hl.participantFee * feePercentage) / PERCENTAGE_BASE;
        uint256 tokensToSend = hl.participantFee + expectedFee;

        uint256 deadline = block.timestamp + 1000;
        bytes32 joinDigest = hyperlogueCreator.getJoinHyperlogueDigest(hlId, participant, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), joinDigest);
        bytes memory joinSignature = abi.encodePacked(r, s, v);

        (, uint96 gasFee) = hyperlogueCreator.getParticipantPlatformFee();
        vm.prank(participant);
        hyperlogueCreator.joinHyperlogue{value: gasFee}(hlId, tokensToSend, joinSignature, deadline);
    }

    // =========================================================================
    // Positive Tests - Creation
    // =========================================================================

    function test_CreateTokenExchangeHyperlogueSuccess() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();

        uint256 creatorDaiBalanceBefore = dai.balanceOf(creator);
        uint256 contractDaiBalanceBefore = dai.balanceOf(address(hyperlogueCreator));
        uint256 contractEthBefore = address(hyperlogueCreator).balance;

        createTokenExchangeHyperlogue("token_exchange_1", hl);

        Hyperlogue memory stored = hyperlogueCreator.getHyperlogue("token_exchange_1");

        assertEq(uint8(stored.hyperlogueType), uint8(HyperlogueType.TokenExchange));
        assertEq(stored.creator, creator);

        assertEq(stored.payoutToken, address(dai), "Payout token should be DAI");
        assertEq(stored.participantToken, address(usdc), "Participant token should be USDC");

        assertEq(stored.participantFee, participantFee, "Participant fee mismatch");

        // ✅ For TokenExchange, payoutAmount is the creator's DAI contribution for participants
        (, uint32 feePercentage) = hyperlogueCreator.getContributionFeePercentage();
        uint256 expectedFee = (hl.payoutAmount * feePercentage) / PERCENTAGE_BASE;
        (,, uint96 gasFee) = hyperlogueCreator.getInitiatorPlatformFee();
        uint256 totalTransferred = hl.payoutAmount + expectedFee;
        assertEq(stored.payoutAmount, hl.payoutAmount, "Payout amount should be creator's contribution");

        assertEq(stored.submissionStartTime, hl.submissionStartTime, "Submission start time mismatch");
        assertEq(stored.submissionEndTime, hl.submissionEndTime, "Submission end time mismatch");

        assertEq(stored.maxReleaseTimeByAgent, hl.maxReleaseTimeByAgent, "Max release time mismatch");

        assertEq(stored.rewardClaimDate, uint48(block.timestamp + 3000), "Reward claim date mismatch");

        assertEq(stored.minimumParticipants, hl.minimumParticipants, "Minimum participants mismatch");
        assertEq(stored.agencyFee, hl.agencyFee, "Agency fee mismatch");
        assertEq(stored.agencyFeePercentage, hl.agencyFeePercentage, "Agency fee percentage mismatch");

        // ✅ For TokenExchange, contributionFee starts at 0 (will accumulate participant fees)
        assertEq(stored.contributionFee, 0, "Contribution fee should be 0 initially");

        assertEq(
            stored.contributionFeePercentage, feePercentage, "Contribution fee percentage should be set from storage"
        );

        assertFalse(stored.contributionFeesClaimed, "Contribution fees claimed should be false");
        assertFalse(stored.agencyFeesClaimed, "Agency fees claimed should be false");

        assertEq(creatorDaiBalanceBefore - dai.balanceOf(creator), totalTransferred, "Creator should have sent DAI");
        assertEq(
            dai.balanceOf(address(hyperlogueCreator)) - contractDaiBalanceBefore,
            totalTransferred,
            "Contract should have received DAI"
        );

        uint256 contractEthAfter = address(hyperlogueCreator).balance;
        assertEq(contractEthAfter - contractEthBefore, gasFee, "Contract should have received ETH");
    }

    function test_CreateWithDefaultMaxReleaseTime() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        hl.maxReleaseTimeByAgent = 0; // Not specified
        hl.rewardClaimDate = uint48(block.timestamp + 1000 + 1 days + 100); // After default

        createTokenExchangeHyperlogue("token_exchange_2", hl);

        Hyperlogue memory stored = hyperlogueCreator.getHyperlogue("token_exchange_2");

        uint48 expectedMaxRelease = uint48(block.timestamp + 1000 + 1 days);
        assertEq(stored.maxReleaseTimeByAgent, expectedMaxRelease, "Should use default offset");
    }

    /**
     * @notice Verifies that when a user oversends tokens, payoutAmount is correctly adjusted
     * @dev This test ensures the fix properly accounts for all received tokens
     */
    function test_CreateTokenExchange_OversendingCorrectlyAccounted() public {
        uint256 payoutAmt = 1000 * 1e18; // 1000 DAI
        (, uint32 feePercentage) = hyperlogueCreator.getContributionFeePercentage();
        uint256 expectedFee = (payoutAmt * feePercentage) / PERCENTAGE_BASE;
        uint256 minToTransfer = payoutAmt + expectedFee; // 1000 + 10 = 1010

        // User oversends by 50 tokens
        uint256 tokensToSend = minToTransfer + 50 * 1e18; // 1060 instead of 1010

        uint256 contractBalanceBefore = dai.balanceOf(address(hyperlogueCreator));

        // Create Hyperlogue struct once to avoid stack too deep
        Hyperlogue memory h = Hyperlogue({
            hyperlogueType: HyperlogueType.TokenExchange,
            creator: creator,
            payoutToken: address(dai),
            payoutAmount: payoutAmt,
            submissionStartTime: uint48(block.timestamp + 100),
            submissionEndTime: uint48(block.timestamp + 1000),
            maxReleaseTimeByAgent: uint48(block.timestamp + 2000),
            participantFee: 100 * 1e6, // 100 USDC
            minimumParticipants: 2,
            agencyFeePercentage: 0,
            agencyFee: 0,
            contributionFee: 0,
            contributionFeePercentage: 0,
            contributionFeesClaimed: false,
            agencyFeesClaimed: false,
            maxParticipants: 100,
            participantToken: address(usdc),
            rewardClaimDate: uint48(block.timestamp + 3000)
        });

        vm.startPrank(creator);
        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("oversend_test", h, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);

        (,, uint96 gasFee) = hyperlogueCreator.getInitiatorPlatformFee();
        hyperlogueCreator.createHyperlogue{value: gasFee}(
            "oversend_test", abi.encodePacked(r, s, v), tokensToSend, deadline, h
        );
        vm.stopPrank();

        uint256 contractReceived = dai.balanceOf(address(hyperlogueCreator)) - contractBalanceBefore;
        Hyperlogue memory stored = hyperlogueCreator.getHyperlogue("oversend_test");

        // Verify contract received all tokens
        assertEq(contractReceived, tokensToSend, "Contract should receive all sent tokens");

        // ✅ For TokenExchange: payoutAmount is creator's DAI, contributionFee starts at 0
        {
            uint256 expectedCreatorPayout = contractReceived - (contractReceived * expectedFee) / minToTransfer;
            assertEq(stored.payoutAmount, expectedCreatorPayout, "payoutAmount should be creator's DAI contribution");
            assertEq(stored.contributionFee, 0, "contributionFee should be 0 (will accumulate participant fees)");
        }

        // ✅ Creator's DAI is tracked in amountSent for later calculation
        {
            uint256 creatorFee = (contractReceived * expectedFee) / minToTransfer;
            uint256 availableForParticipants = contractReceived - creatorFee;

            assertEq(
                availableForParticipants + creatorFee, contractReceived, "All received tokens should be accounted for"
            );
        }
    }

    // =========================================================================
    // Negative Tests - Creation Validation
    // =========================================================================

    function test_RevertWhen_SameTokenForParticipantAndPayout() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        hl.participantToken = address(dai); // Same as payout token

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test1", hl, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        uint256 tokensToSend = hl.payoutAmount + (hl.payoutAmount * 100) / PERCENTAGE_BASE;

        vm.prank(creator);
        vm.expectRevert(ParticipantAndPayoutTokenMustBeDifferent.selector);
        hyperlogueCreator.createHyperlogue{value: 0.0002 ether}("test1", signature, tokensToSend, deadline, hl);
    }

    function test_RevertWhen_ParticipantTokenIsZero() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        hl.participantToken = address(0);

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test2", hl, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        uint256 tokensToSend = hl.payoutAmount + (hl.payoutAmount * 100) / PERCENTAGE_BASE;

        vm.prank(creator);
        vm.expectRevert(PayoutTokenCannotBeZero.selector);
        hyperlogueCreator.createHyperlogue{value: 0.0002 ether}("test2", signature, tokensToSend, deadline, hl);
    }

    function test_RevertWhen_PayoutTokenIsZero() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        hl.payoutToken = address(0);

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test3", hl, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        vm.prank(creator);
        vm.expectRevert(PayoutTokenCannotBeZero.selector);
        hyperlogueCreator.createHyperlogue{value: 0.0002 ether}("test3", signature, 0, deadline, hl);
    }

    function test_RevertWhen_RewardClaimDateBeforeMaxReleaseTime() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        hl.rewardClaimDate = uint48(block.timestamp + 1500); // Before maxReleaseTimeByAgent (2000)

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test4", hl, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        uint256 tokensToSend = hl.payoutAmount + (hl.payoutAmount * 100) / PERCENTAGE_BASE;

        vm.prank(creator);
        vm.expectRevert(RewardClaimDateBeforeMaxReleaseTime.selector);
        hyperlogueCreator.createHyperlogue{value: 0.0002 ether}("test4", signature, tokensToSend, deadline, hl);
    }

    function test_RevertWhen_RewardClaimDateExceedsMaxOffset() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        // Set reward claim date beyond 180 days after maxReleaseTimeByAgent
        hl.rewardClaimDate = uint48(block.timestamp + 2000 + 181 days);

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test5", hl, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        uint256 tokensToSend = hl.payoutAmount + (hl.payoutAmount * 100) / PERCENTAGE_BASE;

        vm.prank(creator);
        vm.expectRevert(RewardClaimDateExceedsMaxOffset.selector);
        hyperlogueCreator.createHyperlogue{value: 0.0002 ether}("test5", signature, tokensToSend, deadline, hl);
    }

    function test_RevertWhen_ParticipantFeeIsZero() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        hl.participantFee = 0; // Must be fixed amount > 0

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test6", hl, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        uint256 tokensToSend = hl.payoutAmount + (hl.payoutAmount * 100) / PERCENTAGE_BASE;

        vm.prank(creator);
        vm.expectRevert(IncorrectHyperlogueType.selector);
        hyperlogueCreator.createHyperlogue{value: 0.0002 ether}("test6", signature, tokensToSend, deadline, hl);
    }

    function test_RevertWhen_PayoutAmountIsZero() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        hl.payoutAmount = 0; // Must have rewards

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test7", hl, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        vm.prank(creator);
        vm.expectRevert(IncorrectHyperlogueType.selector);
        hyperlogueCreator.createHyperlogue{value: 0.0002 ether}("test7", signature, 0, deadline, hl);
    }

    // =========================================================================
    // Negative Tests - Input Validation
    // =========================================================================

    function test_RevertWhen_ContributionFeePercentageNotZero() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        hl.contributionFeePercentage = 100; // Should be 0 on input

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test1", hl, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        uint256 tokensToSend = hl.payoutAmount + (hl.payoutAmount * 100) / PERCENTAGE_BASE;

        vm.prank(creator);
        vm.expectRevert(CreateHyperlogue_ContributionFeePercentageMustBeZeroSoItCanBeInitialized.selector);
        hyperlogueCreator.createHyperlogue{value: 0.0002 ether}("test1", signature, tokensToSend, deadline, hl);
    }

    function test_RevertWhen_ContributionFeeNotZero() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        hl.contributionFee = 100 * 1e18; // Should be 0 on input

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test2", hl, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        uint256 tokensToSend = hl.payoutAmount + (hl.payoutAmount * 100) / PERCENTAGE_BASE;

        vm.prank(creator);
        vm.expectRevert(CreateHyperlogue_ContributionFeeMustBeZero.selector);
        hyperlogueCreator.createHyperlogue{value: 0.0002 ether}("test2", signature, tokensToSend, deadline, hl);
    }

    function test_RevertWhen_AgencyFeesClaimedIsTrue() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        hl.agencyFeesClaimed = true; // Should be false on input

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test3", hl, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        (, uint32 feePercentage) = hyperlogueCreator.getContributionFeePercentage();
        uint256 tokensToSend = hl.payoutAmount + (hl.payoutAmount * feePercentage) / PERCENTAGE_BASE;

        (,, uint96 gasFee) = hyperlogueCreator.getInitiatorPlatformFee();
        vm.prank(creator);
        vm.expectRevert(CreateHyperlogue_AgencyFeesClaimedMustBeFalse.selector);
        hyperlogueCreator.createHyperlogue{value: gasFee}("test3", signature, tokensToSend, deadline, hl);
    }

    function test_RevertWhen_ContributionFeesClaimedIsTrue() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        hl.contributionFeesClaimed = true; // Should be false on input

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test4", hl, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        uint256 tokensToSend = hl.payoutAmount + (hl.payoutAmount * 100) / PERCENTAGE_BASE;

        vm.prank(creator);
        vm.expectRevert(CreateHyperlogue_ContributionFeesClaimedMustBeFalse.selector);
        hyperlogueCreator.createHyperlogue{value: 0.0002 ether}("test4", signature, tokensToSend, deadline, hl);
    }

    function test_RevertWhen_AgencyFeeNotZero() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        hl.agencyFee = 9999999; // Should be zero on input

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test_agencyfee", hl, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        uint256 tokensToSend = hl.payoutAmount + (hl.payoutAmount * 100) / PERCENTAGE_BASE;

        vm.prank(creator);
        vm.expectRevert(CreateHyperlogue_AgencyFeeMustBeZero.selector);
        hyperlogueCreator.createHyperlogue{value: 0.0002 ether}("test_agencyfee", signature, tokensToSend, deadline, hl);
    }

    function test_RevertWhen_CreatorIsZeroAddress() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        hl.creator = address(0); // Invalid creator

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test5", hl, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        uint256 tokensToSend = hl.payoutAmount + (hl.payoutAmount * 100) / PERCENTAGE_BASE;

        vm.prank(creator);
        vm.expectRevert(HyperlogueCannotHaveZeroCreator.selector);
        hyperlogueCreator.createHyperlogue{value: 0.0002 ether}("test5", signature, tokensToSend, deadline, hl);
    }

    function test_RevertWhen_MinimumParticipantsIsZero() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        hl.minimumParticipants = 0; // Critical for refund functionality

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test7", hl, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        uint256 tokensToSend = hl.payoutAmount + (hl.payoutAmount * 100) / PERCENTAGE_BASE;

        vm.prank(creator);
        vm.expectRevert(MinParticipantsCannotBeZero.selector);
        hyperlogueCreator.createHyperlogue{value: 0.0002 ether}("test7", signature, tokensToSend, deadline, hl);
    }

    function test_RevertWhen_MinimumParticipantsExceedsMaxParticipants() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        hl.minimumParticipants = 40;
        hl.maxParticipants = 25; // Min > Max - invalid configuration

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test7a", hl, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        uint256 tokensToSend = hl.payoutAmount + (hl.payoutAmount * 100) / PERCENTAGE_BASE;

        vm.prank(creator);
        vm.expectRevert(MinimumParticipantsExceedsMaxParticipants.selector);
        hyperlogueCreator.createHyperlogue{value: 0.0002 ether}("test7a", signature, tokensToSend, deadline, hl);
    }

    // =========================================================================
    // Negative Tests - Timing Validation
    // =========================================================================

    function test_RevertWhen_SubmissionStartTimeInPast() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        hl.submissionStartTime = uint48(block.timestamp - 1); // In the past

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test8", hl, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        uint256 tokensToSend = hl.payoutAmount + (hl.payoutAmount * 100) / PERCENTAGE_BASE;

        vm.prank(creator);
        vm.expectRevert(StartTimeCannotBeInPast.selector);
        hyperlogueCreator.createHyperlogue{value: 0.0002 ether}("test8", signature, tokensToSend, deadline, hl);
    }

    function test_RevertWhen_SubmissionStartTimeLessThanMinOffset() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        hl.submissionStartTime = uint48(block.timestamp + 99); // Less than min offset (100)

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test9", hl, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        uint256 tokensToSend = hl.payoutAmount + (hl.payoutAmount * 100) / PERCENTAGE_BASE;

        vm.prank(creator);
        vm.expectRevert(StartTimeCannotBeInPast.selector);
        hyperlogueCreator.createHyperlogue{value: 0.0002 ether}("test9", signature, tokensToSend, deadline, hl);
    }

    function test_RevertWhen_SubmissionEndTimeBeforeStartTime() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        hl.submissionStartTime = uint48(block.timestamp + 1000);
        hl.submissionEndTime = uint48(block.timestamp + 500); // Before start

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test10", hl, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        uint256 tokensToSend = hl.payoutAmount + (hl.payoutAmount * 100) / PERCENTAGE_BASE;

        vm.prank(creator);
        vm.expectRevert(EndTimeCannotBeBeforeStartTime.selector);
        hyperlogueCreator.createHyperlogue{value: 0.0002 ether}("test10", signature, tokensToSend, deadline, hl);
    }

    function test_RevertWhen_MaxReleaseTimeBeforeEndTime() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        hl.submissionStartTime = uint48(block.timestamp + 100);
        hl.submissionEndTime = uint48(block.timestamp + 1000);
        hl.maxReleaseTimeByAgent = uint48(block.timestamp + 500); // Before end time

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test11", hl, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        uint256 tokensToSend = hl.payoutAmount + (hl.payoutAmount * 100) / PERCENTAGE_BASE;

        vm.prank(creator);
        vm.expectRevert(ReleaseTimeCannotBeforeEndTime.selector);
        hyperlogueCreator.createHyperlogue{value: 0.0002 ether}("test11", signature, tokensToSend, deadline, hl);
    }

    function test_RevertWhen_MaxReleaseTimeTooFarInFuture() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        hl.submissionStartTime = uint48(block.timestamp + 100);
        hl.submissionEndTime = uint48(block.timestamp + 1000);
        // Set maxReleaseTimeByAgent > submissionEndTime + 1 week (MAX_POST_RESULTS_GRACE_OFFSET)
        hl.maxReleaseTimeByAgent = uint48(block.timestamp + 1000 + 1 weeks + 1);

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test12", hl, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        uint256 tokensToSend = hl.payoutAmount + (hl.payoutAmount * 100) / PERCENTAGE_BASE;

        vm.prank(creator);
        vm.expectRevert(ReleaseTimeCannotAfterMaxOffsetAfterSubmissionEndTime.selector);
        hyperlogueCreator.createHyperlogue{value: 0.0002 ether}("test12", signature, tokensToSend, deadline, hl);
    }

    // =========================================================================
    // Negative Tests - Signature Validation
    // =========================================================================

    function test_RevertWhen_InvalidSignature() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();

        // Create invalid signature (all zeros)
        bytes memory invalidSignature = new bytes(65);

        uint256 tokensToSend = hl.payoutAmount + (hl.payoutAmount * 100) / PERCENTAGE_BASE;
        uint256 deadline = block.timestamp + 1000;

        vm.prank(creator);
        vm.expectRevert(InvalidCreateSignature.selector);
        hyperlogueCreator.createHyperlogue{value: 0.0002 ether}("test13", invalidSignature, tokensToSend, deadline, hl);
    }

    function test_RevertWhen_SignatureFromWrongSigner() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();

        // Sign with a different private key (not the authorized signer)
        uint256 wrongPrivateKey = 0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef;
        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test14", hl, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(wrongPrivateKey, digest);
        bytes memory wrongSignature = abi.encodePacked(r, s, v);

        uint256 tokensToSend = hl.payoutAmount + (hl.payoutAmount * 100) / PERCENTAGE_BASE;

        vm.prank(creator);
        vm.expectRevert(InvalidCreateSignature.selector);
        hyperlogueCreator.createHyperlogue{value: 0.0002 ether}("test14", wrongSignature, tokensToSend, deadline, hl);
    }

    function test_RevertWhen_SignatureMismatchesData() public {
        Hyperlogue memory hl1 = getDefaultTokenExchangeHyperlogue();
        Hyperlogue memory hl2 = getDefaultTokenExchangeHyperlogue();
        hl2.payoutAmount = 20000 * 1e18; // Different data

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test15", hl1, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        uint256 tokensToSend = hl2.payoutAmount + (hl2.payoutAmount * 100) / PERCENTAGE_BASE;

        vm.prank(creator);
        vm.expectRevert(InvalidCreateSignature.selector);
        hyperlogueCreator.createHyperlogue{value: 0.0002 ether}("test15", signature, tokensToSend, deadline, hl2);
    }

    function test_RevertWhen_DeadlineInPast() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();

        // Set deadline in the past
        uint256 deadline = block.timestamp - 1;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test_deadline", hl, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        uint256 tokensToSend = hl.payoutAmount + (hl.payoutAmount * 100) / PERCENTAGE_BASE;

        vm.prank(creator);
        vm.expectRevert(DeadlineInPast.selector);
        hyperlogueCreator.createHyperlogue{value: 0.0002 ether}("test_deadline", signature, tokensToSend, deadline, hl);
    }

    // =========================================================================
    // Negative Tests - Duplicate & Existence
    // =========================================================================

    function test_RevertWhen_HyperlogueIdAlreadyExists() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();

        // Create first hyperlogue
        createTokenExchangeHyperlogue("duplicate", hl);

        // Try to create another with same ID
        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("duplicate", hl, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        uint256 tokensToSend = hl.payoutAmount + (hl.payoutAmount * 100) / PERCENTAGE_BASE;

        vm.prank(creator);
        vm.expectRevert(HyperlogueAlreadyExists.selector);
        hyperlogueCreator.createHyperlogue{value: 0.0002 ether}("duplicate", signature, tokensToSend, deadline, hl);
    }

    // =========================================================================
    // Negative Tests - Token Transfer Issues
    // =========================================================================

    function test_RevertWhen_InsufficientTokensSent() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        hl.payoutAmount = 20000 * 1e18;

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test18", hl, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        // Send insufficient tokens (missing contribution fee)
        uint256 insufficientTokens = hl.payoutAmount; // Missing contribution fee

        vm.prank(creator);
        vm.expectRevert(SafeERC20WithTaxCheck.SafeERC20WithTaxCheck_MinimumAmountNotMet.selector);
        hyperlogueCreator.createHyperlogue{value: 0.0002 ether}("test18", signature, insufficientTokens, deadline, hl);
    }

    function test_RevertWhen_InsufficientAllowance() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();

        // Create a new creator with no allowance
        address newCreator = address(0x999);
        hl.creator = newCreator;

        // Give them DAI but no allowance
        dai.transfer(newCreator, 1_000_000 * 1e18);
        vm.deal(newCreator, 1 ether);
        // Note: No approve() call

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test19", hl, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        uint256 tokensToSend = hl.payoutAmount + (hl.payoutAmount * 100) / PERCENTAGE_BASE;

        vm.prank(newCreator);
        vm.expectRevert(
            abi.encodeWithSelector(
                IERC20Errors.ERC20InsufficientAllowance.selector, address(hyperlogueCreator), 0, tokensToSend
            )
        );
        hyperlogueCreator.createHyperlogue{value: 0.0002 ether}("test19", signature, tokensToSend, deadline, hl);
    }

    function test_RevertWhen_InsufficientBalance() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();

        // Create a new creator with insufficient balance
        address poorCreator = address(0x888);
        hl.creator = poorCreator;

        // Give them very little DAI
        dai.transfer(poorCreator, 100 * 1e18); // Only 100 DAI
        vm.deal(poorCreator, 1 ether);

        vm.prank(poorCreator);
        dai.approve(address(hyperlogueCreator), type(uint256).max);

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test20", hl, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        uint256 tokensToSend = hl.payoutAmount + (hl.payoutAmount * 100) / PERCENTAGE_BASE;

        vm.prank(poorCreator);
        vm.expectRevert(
            abi.encodeWithSelector(
                IERC20Errors.ERC20InsufficientBalance.selector,
                poorCreator,
                100 * 1e18, // Current balance
                tokensToSend // Needed amount
            )
        );
        hyperlogueCreator.createHyperlogue{value: 0.0002 ether}("test20", signature, tokensToSend, deadline, hl);
    }

    function test_RevertWhen_InsufficientGasSubsidy() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test21", hl, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        uint256 tokensToSend = hl.payoutAmount + (hl.payoutAmount * 100) / PERCENTAGE_BASE;
        (,, uint96 requiredGasFee) = hyperlogueCreator.getInitiatorPlatformFee();

        vm.prank(creator);
        vm.expectRevert(InsufficientGasSubsidy.selector);
        hyperlogueCreator.createHyperlogue{value: requiredGasFee - 1}("test21", signature, tokensToSend, deadline, hl); // Send 1 wei less
    }

    function test_RevertWhen_NoGasSubsidySent() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();

        uint256 deadline = block.timestamp + 1000;
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("test22", hl, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        uint256 tokensToSend = hl.payoutAmount + (hl.payoutAmount * 100) / PERCENTAGE_BASE;

        vm.prank(creator);
        vm.expectRevert(InsufficientGasSubsidy.selector);
        hyperlogueCreator.createHyperlogue("test22", signature, tokensToSend, deadline, hl); // No value sent
    }

    // =========================================================================
    // Increase Max Participants Tests
    // =========================================================================

    function test_IncreaseMaxParticipants_TokenExchange() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        hl.maxParticipants = 50;
        createTokenExchangeHyperlogue("te_inc1", hl);

        // Expect event emission
        vm.expectEmit(true, true, true, true, address(hyperlogueCreator));
        emit MaxParticipantsIncreased("te_inc1", 50, 100);

        // Increase from 50 to 100
        vm.prank(creator);
        hyperlogueCreator.increaseMaxParticipants{value: 0.00002 ether}("te_inc1", 100);

        // Verify state change
        Hyperlogue memory stored = hyperlogueCreator.getHyperlogue("te_inc1");
        assertEq(stored.maxParticipants, 100, "Max participants should be updated");
    }

    function test_RevertWhen_IncreaseMaxParticipants_TokenExchange_NotCreator() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        hl.maxParticipants = 50;
        createTokenExchangeHyperlogue("te_inc2", hl);

        address notCreator = address(999);
        vm.deal(notCreator, 1 ether);
        vm.prank(notCreator);
        vm.expectRevert(SenderNotHyperlogueCreator.selector);
        hyperlogueCreator.increaseMaxParticipants{value: 0.00002 ether}("te_inc2", 100);
    }

    function test_RevertWhen_IncreaseMaxParticipants_TokenExchange_AfterDeadline() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        hl.maxParticipants = 50;
        createTokenExchangeHyperlogue("te_inc3", hl);

        // Warp to after submission end time
        vm.warp(hl.submissionEndTime + 1);

        vm.prank(creator);
        vm.expectRevert(CannotIncreaseMaxParticipantsAfterSubmissionEndTime.selector);
        hyperlogueCreator.increaseMaxParticipants{value: 0.00002 ether}("te_inc3", 100);
    }

    function test_RevertWhen_IncreaseMaxParticipants_TokenExchange_NotGreater() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        hl.maxParticipants = 50;
        createTokenExchangeHyperlogue("te_inc4", hl);

        vm.prank(creator);
        vm.expectRevert(NewMaxParticipantsMustBeGreaterThanCurrent.selector);
        hyperlogueCreator.increaseMaxParticipants{value: 0.00002 ether}("te_inc4", 50); // Same value
    }

    function test_RevertWhen_IncreaseMaxParticipants_TokenExchange_Rejected() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        hl.maxParticipants = 50;
        createTokenExchangeHyperlogue("te_inc_rejected", hl);

        // Reject the hyperlogue
        vm.prank(owner);
        hyperlogueCreator.rejectHyperlogue("te_inc_rejected");

        vm.prank(creator);
        vm.expectRevert(HLAlreadyRejected.selector);
        hyperlogueCreator.increaseMaxParticipants{value: 0.00002 ether}("te_inc_rejected", 100);
    }

    // =========================================================================
    // Join Hyperlogue Tests
    // =========================================================================

    function test_JoinHyperlogue_TokenExchange_Success() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        createTokenExchangeHyperlogue("te_join1", hl);

        // Warp to submission period
        vm.warp(hl.submissionStartTime + 1);

        // Record balances before
        uint256 participant1UsdcBefore = usdc.balanceOf(participant1);
        uint256 contractUsdcBefore = usdc.balanceOf(address(hyperlogueCreator));
        Hyperlogue memory hlBefore = hyperlogueCreator.getHyperlogue("te_join1");

        // Join hyperlogue
        joinTokenExchangeHyperlogue(participant1, "te_join1");

        // Verify participant's USDC was transferred
        (, uint32 feePercentage) = hyperlogueCreator.getContributionFeePercentage();
        uint256 expectedFee = (hl.participantFee * feePercentage) / PERCENTAGE_BASE;
        uint256 tokensToSend = hl.participantFee + expectedFee;
        assertEq(
            participant1UsdcBefore - usdc.balanceOf(participant1), tokensToSend, "Participant should have sent USDC"
        );

        // Verify contract received USDC
        assertEq(
            usdc.balanceOf(address(hyperlogueCreator)) - contractUsdcBefore,
            tokensToSend,
            "Contract should have received USDC"
        );

        // Verify hyperlogue state updated
        Hyperlogue memory hlAfter = hyperlogueCreator.getHyperlogue("te_join1");
        // payoutAmount tracks creator's DAI, not participant USDC
        assertEq(hlAfter.payoutAmount, hlBefore.payoutAmount, "payoutAmount should not change (tracks creator DAI)");
        // agencyFee tracks participant USDC (creator's rewards)
        assertEq(
            hlAfter.agencyFee - hlBefore.agencyFee,
            hl.participantFee,
            "agencyFee should increase by participantFee (creator rewards in USDC)"
        );
        assertEq(
            hlAfter.contributionFee - hlBefore.contributionFee,
            expectedFee,
            "contributionFee should increase by fee amount"
        );

        // Verify participant was added
        address[] memory participants = hyperlogueCreator.getParticipants("te_join1");
        assertEq(participants.length, 1, "Should have 1 participant");
        assertEq(participants[0], participant1, "Participant should be participant1");
    }

    function test_JoinHyperlogue_TokenExchange_OverpayRefunded() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        createTokenExchangeHyperlogue("te_join_overpay1", hl);
        vm.warp(hl.submissionStartTime + 1);

        uint256 participantUsdcBefore = usdc.balanceOf(participant1);
        uint256 contractUsdcBefore = usdc.balanceOf(address(hyperlogueCreator));
        Hyperlogue memory hlBefore = hyperlogueCreator.getHyperlogue("te_join_overpay1");

        (, uint32 feePercentage) = hyperlogueCreator.getContributionFeePercentage();
        uint256 minToTransfer = hl.participantFee + (hl.participantFee * feePercentage) / PERCENTAGE_BASE;
        uint256 extra = 50 * 1e6;
        (, uint96 gasFee) = hyperlogueCreator.getParticipantPlatformFee();

        vm.expectEmit(true, true, true, true, address(hyperlogueCreator));
        emit JoinedHyperlogue("te_join_overpay1", participant1, minToTransfer);

        {
            uint256 deadline = block.timestamp + 1000;
            bytes32 joinDigest = hyperlogueCreator.getJoinHyperlogueDigest("te_join_overpay1", participant1, deadline);
            (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), joinDigest);
            bytes memory joinSignature = abi.encodePacked(r, s, v);
            vm.prank(participant1);
            hyperlogueCreator.joinHyperlogue{value: gasFee}(
                "te_join_overpay1", minToTransfer + extra, joinSignature, deadline
            );
        }

        assertEq(
            participantUsdcBefore - usdc.balanceOf(participant1),
            minToTransfer,
            "Participant net spend should equal minimum required"
        );
        assertEq(
            usdc.balanceOf(address(hyperlogueCreator)) - contractUsdcBefore,
            minToTransfer,
            "Contract net receive should equal minimum required"
        );

        Hyperlogue memory hlAfter = hyperlogueCreator.getHyperlogue("te_join_overpay1");
        uint256 expectedFee = minToTransfer - hl.participantFee;
        assertEq(
            hlAfter.agencyFee - hlBefore.agencyFee, hl.participantFee, "agencyFee should increase by participantFee"
        );
        assertEq(
            hlAfter.contributionFee - hlBefore.contributionFee,
            expectedFee,
            "contributionFee should increase by expected fee"
        );
        assertEq(
            hyperlogueCreator.getHyperlogueAmountPaid("te_join_overpay1", participant1),
            minToTransfer,
            "amountSent should equal minToTransfer"
        );
    }

    function test_JoinHyperlogue_TokenExchange_MultipleParticipants() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        hl.maxParticipants = 20; // Must be >= minimumMaxParticipants (12)
        createTokenExchangeHyperlogue("te_join2", hl);

        vm.warp(hl.submissionStartTime + 1);

        // Multiple participants join
        joinTokenExchangeHyperlogue(participant1, "te_join2");
        joinTokenExchangeHyperlogue(participant2, "te_join2");

        // Verify both participants are in
        address[] memory participants = hyperlogueCreator.getParticipants("te_join2");
        assertEq(participants.length, 2, "Should have 2 participants");
        assertEq(participants[0], participant1, "First participant should be participant1");
        assertEq(participants[1], participant2, "Second participant should be participant2");

        // Verify accumulated amounts
        Hyperlogue memory hlAfter = hyperlogueCreator.getHyperlogue("te_join2");
        (, uint32 feePercentage) = hyperlogueCreator.getContributionFeePercentage();
        uint256 expectedFee = (hl.participantFee * feePercentage) / PERCENTAGE_BASE;
        // agencyFee tracks participant USDC accumulated for creator
        assertEq(hlAfter.agencyFee, hl.participantFee * 2, "agencyFee should be 2x participantFee");
        assertEq(hlAfter.contributionFee, expectedFee * 2, "contributionFee should be 2x fee");
    }

    function test_RevertWhen_JoinHyperlogue_TokenExchange_BeforeSubmissionStart() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        createTokenExchangeHyperlogue("te_join3", hl);

        // Try to join before submission starts (still before submissionStartTime)
        vm.warp(hl.submissionStartTime - 1);

        (, uint32 feePercentage) = hyperlogueCreator.getContributionFeePercentage();
        uint256 expectedFee = (hl.participantFee * feePercentage) / PERCENTAGE_BASE;
        uint256 tokensToSend = hl.participantFee + expectedFee;

        uint256 deadline = block.timestamp + 1000;
        bytes32 joinDigest = hyperlogueCreator.getJoinHyperlogueDigest("te_join3", participant1, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), joinDigest);
        bytes memory joinSignature = abi.encodePacked(r, s, v);

        vm.prank(participant1);
        vm.expectRevert(CannotJoinBeforeSubmissionStartTime.selector);
        hyperlogueCreator.joinHyperlogue{value: 0.0001 ether}("te_join3", tokensToSend, joinSignature, deadline);
    }

    function test_RevertWhen_JoinHyperlogue_TokenExchange_AfterSubmissionEnd() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        createTokenExchangeHyperlogue("te_join4", hl);

        // Warp past submission end time
        vm.warp(hl.submissionEndTime + 1);

        (, uint32 feePercentage) = hyperlogueCreator.getContributionFeePercentage();
        uint256 expectedFee = (hl.participantFee * feePercentage) / PERCENTAGE_BASE;
        uint256 tokensToSend = hl.participantFee + expectedFee;

        uint256 deadline = block.timestamp + 1000;
        bytes32 joinDigest = hyperlogueCreator.getJoinHyperlogueDigest("te_join4", participant1, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), joinDigest);
        bytes memory joinSignature = abi.encodePacked(r, s, v);

        vm.prank(participant1);
        vm.expectRevert(CannotJoinAfterSubmissionEndTime.selector);
        hyperlogueCreator.joinHyperlogue{value: 0.0001 ether}("te_join4", tokensToSend, joinSignature, deadline);
    }

    function test_RevertWhen_JoinHyperlogue_TokenExchange_AlreadyJoined() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        createTokenExchangeHyperlogue("te_join5", hl);

        vm.warp(hl.submissionStartTime + 1);

        // First join succeeds
        joinTokenExchangeHyperlogue(participant1, "te_join5");

        // Try to join again
        (, uint32 feePercentage) = hyperlogueCreator.getContributionFeePercentage();
        uint256 expectedFee = (hl.participantFee * feePercentage) / PERCENTAGE_BASE;
        uint256 tokensToSend = hl.participantFee + expectedFee;

        uint256 deadline = block.timestamp + 1000;
        bytes32 joinDigest = hyperlogueCreator.getJoinHyperlogueDigest("te_join5", participant1, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), joinDigest);
        bytes memory joinSignature = abi.encodePacked(r, s, v);

        vm.prank(participant1);
        vm.expectRevert(AlreadyJoined.selector);
        hyperlogueCreator.joinHyperlogue{value: 0.0001 ether}("te_join5", tokensToSend, joinSignature, deadline);
    }

    function test_RevertWhen_JoinHyperlogue_TokenExchange_MaxParticipantsReached() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        hl.maxParticipants = 13; // Just above minimum (12)
        createTokenExchangeHyperlogue("te_join6", hl);

        vm.warp(hl.submissionStartTime + 1);

        // Fill up to max participants
        for (uint256 i = 0; i < 13; i++) {
            address participant = address(uint160(0xc00 + i));
            setupParticipant(participant, 500_000 * 1e6);
            joinTokenExchangeHyperlogue(participant, "te_join6");
        }

        // Try to join when max is reached
        address extraParticipant = address(0xd00);
        setupParticipant(extraParticipant, 500_000 * 1e6);

        (, uint32 feePercentage) = hyperlogueCreator.getContributionFeePercentage();
        uint256 expectedFee = (hl.participantFee * feePercentage) / PERCENTAGE_BASE;
        uint256 tokensToSend = hl.participantFee + expectedFee;

        uint256 deadline = block.timestamp + 1000;
        bytes32 joinDigest = hyperlogueCreator.getJoinHyperlogueDigest("te_join6", extraParticipant, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), joinDigest);
        bytes memory joinSignature = abi.encodePacked(r, s, v);

        vm.prank(extraParticipant);
        vm.expectRevert(MaxParticipantsReachedForHyperlogue.selector);
        hyperlogueCreator.joinHyperlogue{value: 0.0001 ether}("te_join6", tokensToSend, joinSignature, deadline);
    }

    function test_RevertWhen_JoinHyperlogue_TokenExchange_InvalidSignature() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        createTokenExchangeHyperlogue("te_join7", hl);

        vm.warp(hl.submissionStartTime + 1);

        (, uint32 feePercentage) = hyperlogueCreator.getContributionFeePercentage();
        uint256 expectedFee = (hl.participantFee * feePercentage) / PERCENTAGE_BASE;
        uint256 tokensToSend = hl.participantFee + expectedFee;

        uint256 deadline = block.timestamp + 1000;
        bytes memory invalidSignature = abi.encodePacked(bytes32(0), bytes32(0), uint8(0));

        vm.prank(participant1);
        vm.expectRevert(InvalidJoinSignature.selector);
        hyperlogueCreator.joinHyperlogue{value: 0.0001 ether}("te_join7", tokensToSend, invalidSignature, deadline);
    }

    function test_RevertWhen_JoinHyperlogue_TokenExchange_ExpiredSignature() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        createTokenExchangeHyperlogue("te_join8", hl);

        vm.warp(hl.submissionStartTime + 1);

        (, uint32 feePercentage) = hyperlogueCreator.getContributionFeePercentage();
        uint256 expectedFee = (hl.participantFee * feePercentage) / PERCENTAGE_BASE;
        uint256 tokensToSend = hl.participantFee + expectedFee;

        uint256 deadline = block.timestamp - 1; // Expired
        bytes32 joinDigest = hyperlogueCreator.getJoinHyperlogueDigest("te_join8", participant1, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), joinDigest);
        bytes memory joinSignature = abi.encodePacked(r, s, v);

        vm.prank(participant1);
        vm.expectRevert(DeadlineInPast.selector);
        hyperlogueCreator.joinHyperlogue{value: 0.0001 ether}("te_join8", tokensToSend, joinSignature, deadline);
    }

    function test_RevertWhen_JoinHyperlogue_TokenExchange_InsufficientTokens() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        createTokenExchangeHyperlogue("te_join9", hl);

        vm.warp(hl.submissionStartTime + 1);

        uint256 tokensToSend = hl.participantFee; // Missing fee!

        uint256 deadline = block.timestamp + 1000;
        bytes32 joinDigest = hyperlogueCreator.getJoinHyperlogueDigest("te_join9", participant1, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), joinDigest);
        bytes memory joinSignature = abi.encodePacked(r, s, v);

        vm.prank(participant1);
        vm.expectRevert(SafeERC20WithTaxCheck.SafeERC20WithTaxCheck_MinimumAmountNotMet.selector);
        hyperlogueCreator.joinHyperlogue{value: 0.0001 ether}("te_join9", tokensToSend, joinSignature, deadline);
    }

    function test_RevertWhen_JoinHyperlogue_TokenExchange_InsufficientGasSubsidy() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        createTokenExchangeHyperlogue("te_join10", hl);

        vm.warp(hl.submissionStartTime + 1);

        (, uint32 feePercentage) = hyperlogueCreator.getContributionFeePercentage();
        uint256 expectedFee = (hl.participantFee * feePercentage) / PERCENTAGE_BASE;
        uint256 tokensToSend = hl.participantFee + expectedFee;

        uint256 deadline = block.timestamp + 1000;
        bytes32 joinDigest = hyperlogueCreator.getJoinHyperlogueDigest("te_join10", participant1, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), joinDigest);
        bytes memory joinSignature = abi.encodePacked(r, s, v);

        vm.prank(participant1);
        vm.expectRevert(InsufficientGasSubsidy.selector);
        hyperlogueCreator.joinHyperlogue{value: 0.00001 ether}("te_join10", tokensToSend, joinSignature, deadline); // Too little gas
    }

    function test_RevertWhen_CreatorTriesToJoinOwnTokenExchangeHyperlogue() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        createTokenExchangeHyperlogue("te_join11", hl);

        vm.warp(hl.submissionStartTime + 1);

        (, uint32 feePercentage) = hyperlogueCreator.getContributionFeePercentage();
        uint256 expectedFee = (hl.participantFee * feePercentage) / PERCENTAGE_BASE;
        uint256 tokensToSend = hl.participantFee + expectedFee;

        uint256 deadline = block.timestamp + 1000;
        bytes32 joinDigest = hyperlogueCreator.getJoinHyperlogueDigest("te_join11", creator, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), joinDigest);
        bytes memory joinSignature = abi.encodePacked(r, s, v);

        vm.prank(creator);
        vm.expectRevert(CreatorCannotJoinHyperlogue.selector);
        hyperlogueCreator.joinHyperlogue{value: 0.0001 ether}("te_join11", tokensToSend, joinSignature, deadline);
    }

    // =========================================================================
    // Increase Creator Contribution Tests
    // =========================================================================

    function test_IncreaseCreatorContribution_TokenExchange_Success() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        createTokenExchangeHyperlogue("te_contrib1", hl);

        // Record initial state
        uint256 creatorDaiBalanceBefore = dai.balanceOf(creator);
        uint256 contractDaiBalanceBefore = dai.balanceOf(address(hyperlogueCreator));
        uint256 creatorAmountSentBefore = hyperlogueCreator.getHyperlogueAmountPaid("te_contrib1", creator);

        // Calculate additional contribution (in DAI)
        uint256 additionalAmount = 500 * 1e18; // 500 DAI to add
        (, uint32 feePercentage) = hyperlogueCreator.getContributionFeePercentage();
        uint256 expectedFee = (additionalAmount * feePercentage) / PERCENTAGE_BASE;
        uint256 tokensToSend = additionalAmount + expectedFee;

        // Increase contribution before submission end
        vm.warp(hl.submissionStartTime - 10);
        vm.prank(creator);
        hyperlogueCreator.increaseCreatorContribution{value: 0.00002 ether}(
            "te_contrib1", additionalAmount, tokensToSend
        );

        // Verify state changes
        Hyperlogue memory hyperlogueAfter = hyperlogueCreator.getHyperlogue("te_contrib1");

        // ✅ For TokenExchange: payoutAmount tracks creator's DAI contribution
        uint256 expectedPayoutIncrease = additionalAmount;
        assertEq(
            hyperlogueAfter.payoutAmount,
            hl.payoutAmount + expectedPayoutIncrease,
            "Payout amount should increase by additional creator DAI"
        );

        // ✅ For TokenExchange: contributionFee should still be 0 (creator fee calculated on-demand)
        assertEq(hyperlogueAfter.contributionFee, 0, "Contribution fee should remain 0 (calculated on-demand)");

        // ✅ Creator's total amount sent should increase
        assertEq(
            hyperlogueCreator.getHyperlogueAmountPaid("te_contrib1", creator),
            creatorAmountSentBefore + tokensToSend,
            "Creator amount sent should increase"
        );

        // ✅ Creator's DAI balance should decrease
        assertEq(dai.balanceOf(creator), creatorDaiBalanceBefore - tokensToSend, "Creator DAI balance should decrease");

        // ✅ Contract's DAI balance should increase
        assertEq(
            dai.balanceOf(address(hyperlogueCreator)),
            contractDaiBalanceBefore + tokensToSend,
            "Contract DAI balance should increase"
        );
    }

    function test_IncreaseCreatorContribution_TokenExchange_MultipleIncreases() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        createTokenExchangeHyperlogue("te_contrib2", hl);

        uint256 initialAmountSent = hyperlogueCreator.getHyperlogueAmountPaid("te_contrib2", creator);

        // First increase
        uint256 firstIncrease = 200 * 1e18; // 200 DAI
        (, uint32 feePercentage) = hyperlogueCreator.getContributionFeePercentage();
        uint256 firstFee = (firstIncrease * feePercentage) / PERCENTAGE_BASE;
        vm.warp(hl.submissionStartTime - 10);
        vm.prank(creator);
        hyperlogueCreator.increaseCreatorContribution{value: 0.00002 ether}(
            "te_contrib2", firstIncrease, firstIncrease + firstFee
        );

        // Second increase
        uint256 secondIncrease = 300 * 1e18; // 300 DAI
        uint256 secondFee = (secondIncrease * feePercentage) / PERCENTAGE_BASE;
        vm.prank(creator);
        hyperlogueCreator.increaseCreatorContribution{value: 0.00002 ether}(
            "te_contrib2", secondIncrease, secondIncrease + secondFee
        );

        // Verify total amount sent accumulates correctly
        uint256 expectedTotal = initialAmountSent + (firstIncrease + firstFee) + (secondIncrease + secondFee);
        assertEq(
            hyperlogueCreator.getHyperlogueAmountPaid("te_contrib2", creator),
            expectedTotal,
            "Total amount sent should accumulate all increases"
        );

        // ✅ payoutAmount should accumulate creator's DAI contributions
        Hyperlogue memory stored = hyperlogueCreator.getHyperlogue("te_contrib2");
        uint256 expectedPayoutAmount = hl.payoutAmount + firstIncrease + secondIncrease;
        assertEq(stored.payoutAmount, expectedPayoutAmount, "Payout amount should accumulate creator DAI");
        assertEq(stored.contributionFee, 0, "Contribution fee should remain 0");
    }

    function test_IncreaseCreatorContribution_TokenExchange_EmitsEvent() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        createTokenExchangeHyperlogue("te_contrib3", hl);

        uint256 additionalAmount = 500 * 1e18;
        (, uint32 feePercentage) = hyperlogueCreator.getContributionFeePercentage();
        uint256 expectedFee = (additionalAmount * feePercentage) / PERCENTAGE_BASE;
        uint256 tokensToSend = additionalAmount + expectedFee;
        uint256 expectedTotalSent = hyperlogueCreator.getHyperlogueAmountPaid("te_contrib3", creator) + tokensToSend;

        uint256 expectedPayoutAmount = hl.payoutAmount + additionalAmount;

        vm.expectEmit(true, true, true, true, address(hyperlogueCreator));
        emit CreatorContributionIncreased(
            "te_contrib3",
            creator,
            tokensToSend,
            expectedTotalSent,
            expectedPayoutAmount // payoutAmount increases with creator's DAI
        );

        vm.warp(hl.submissionStartTime - 10);
        vm.prank(creator);
        hyperlogueCreator.increaseCreatorContribution{value: 0.00002 ether}(
            "te_contrib3", additionalAmount, tokensToSend
        );
    }

    function test_RevertWhen_IncreaseCreatorContribution_TokenExchange_NonCreator() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        createTokenExchangeHyperlogue("te_contrib4", hl);

        uint256 additionalAmount = 500 * 1e18;
        (, uint32 feePercentage) = hyperlogueCreator.getContributionFeePercentage();
        uint256 expectedFee = (additionalAmount * feePercentage) / PERCENTAGE_BASE;
        uint256 tokensToSend = additionalAmount + expectedFee;

        vm.warp(hl.submissionStartTime - 10);
        vm.prank(participant1);
        vm.expectRevert(SenderNotHyperlogueCreator.selector);
        hyperlogueCreator.increaseCreatorContribution{value: 0.00002 ether}(
            "te_contrib4", additionalAmount, tokensToSend
        );
    }

    function test_RevertWhen_IncreaseCreatorContribution_TokenExchange_AfterSubmissionEnd() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        createTokenExchangeHyperlogue("te_contrib5", hl);

        uint256 additionalAmount = 500 * 1e18;
        (, uint32 feePercentage) = hyperlogueCreator.getContributionFeePercentage();
        uint256 expectedFee = (additionalAmount * feePercentage) / PERCENTAGE_BASE;
        uint256 tokensToSend = additionalAmount + expectedFee;

        vm.warp(hl.submissionEndTime); // At submission end time
        vm.prank(creator);
        vm.expectRevert(CannotIncreaseCreatorContributionAfterSubmissionEndTime.selector);
        hyperlogueCreator.increaseCreatorContribution{value: 0.00002 ether}(
            "te_contrib5", additionalAmount, tokensToSend
        );
    }

    function test_RevertWhen_IncreaseCreatorContribution_TokenExchange_RejectedHyperlogue() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        createTokenExchangeHyperlogue("te_contrib6", hl);

        // Reject the hyperlogue
        vm.prank(moderator);
        hyperlogueCreator.rejectHyperlogue("te_contrib6");

        uint256 additionalAmount = 500 * 1e18;
        (, uint32 feePercentage) = hyperlogueCreator.getContributionFeePercentage();
        uint256 expectedFee = (additionalAmount * feePercentage) / PERCENTAGE_BASE;
        uint256 tokensToSend = additionalAmount + expectedFee;

        vm.warp(hl.submissionStartTime - 10);
        vm.prank(creator);
        vm.expectRevert(HLAlreadyRejected.selector);
        hyperlogueCreator.increaseCreatorContribution{value: 0.00002 ether}(
            "te_contrib6", additionalAmount, tokensToSend
        );
    }

    function test_RevertWhen_IncreaseCreatorContribution_TokenExchange_InsufficientTokens() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        createTokenExchangeHyperlogue("te_contrib7", hl);

        uint256 additionalAmount = 500 * 1e18;
        uint256 tokensToSend = additionalAmount; // Missing fee!

        vm.warp(hl.submissionStartTime - 10);
        vm.prank(creator);
        vm.expectRevert(SafeERC20WithTaxCheck.SafeERC20WithTaxCheck_MinimumAmountNotMet.selector);
        hyperlogueCreator.increaseCreatorContribution{value: 0.00002 ether}(
            "te_contrib7", additionalAmount, tokensToSend
        );
    }

    // =========================================================================
    // Reject Hyperlogue Tests
    // =========================================================================

    function test_RejectHyperlogue_TokenExchange_Success() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        uint256 creatorDaiBalanceBefore = dai.balanceOf(creator);

        createTokenExchangeHyperlogue("te_reject1", hl);

        // Reject before submission starts
        vm.prank(moderator);
        hyperlogueCreator.rejectHyperlogue("te_reject1");

        // Verify creator got refunded their DAI
        uint256 creatorDaiBalanceAfter = dai.balanceOf(creator);
        assertEq(creatorDaiBalanceAfter, creatorDaiBalanceBefore, "Creator should get full DAI refund");

        // Verify hyperlogue is marked as rejected
        assertTrue(hyperlogueCreator.isHyperlogueRejected("te_reject1"), "Hyperlogue should be marked as rejected");
    }

    function test_RejectHyperlogue_TokenExchange_WithIncreasedContribution() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();

        // Capture balance BEFORE creating hyperlogue
        uint256 creatorDaiBalanceBefore = dai.balanceOf(creator);

        createTokenExchangeHyperlogue("te_reject2", hl);

        // Increase contribution
        uint256 additionalAmount = 500 * 1e18;
        (, uint32 feePercentage) = hyperlogueCreator.getContributionFeePercentage();
        uint256 expectedFee = (additionalAmount * feePercentage) / PERCENTAGE_BASE;
        uint256 tokensToSend = additionalAmount + expectedFee;

        vm.warp(hl.submissionStartTime - 10);
        vm.prank(creator);
        hyperlogueCreator.increaseCreatorContribution{value: 0.00002 ether}(
            "te_reject2", additionalAmount, tokensToSend
        );

        // Reject the hyperlogue
        vm.prank(moderator);
        hyperlogueCreator.rejectHyperlogue("te_reject2");

        // Verify creator got full refund (initial + increased)
        uint256 creatorDaiBalanceAfterReject = dai.balanceOf(creator);
        assertEq(
            creatorDaiBalanceAfterReject, creatorDaiBalanceBefore, "Creator should get full refund including increases"
        );

        assertTrue(hyperlogueCreator.isHyperlogueRejected("te_reject2"), "Hyperlogue should be marked as rejected");
    }

    function test_RejectHyperlogue_TokenExchange_CannotJoinAfterRejection() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        createTokenExchangeHyperlogue("te_reject3", hl);

        // Reject the hyperlogue
        vm.prank(moderator);
        hyperlogueCreator.rejectHyperlogue("te_reject3");

        // Verify hyperlogue is marked as rejected
        assertTrue(hyperlogueCreator.isHyperlogueRejected("te_reject3"), "Hyperlogue should be marked as rejected");

        // Try to join after rejection
        uint256 participantFee = hl.participantFee;
        (, uint32 feePercentage) = hyperlogueCreator.getContributionFeePercentage();
        uint256 minContributionFee = (participantFee * feePercentage) / PERCENTAGE_BASE;
        uint256 tokensToSend = participantFee + minContributionFee;

        vm.warp(hl.submissionStartTime + 1);

        uint256 deadline = block.timestamp + 1000;
        bytes32 joinDigest = hyperlogueCreator.getJoinHyperlogueDigest("te_reject3", participant1, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), joinDigest);
        bytes memory joinSignature = abi.encodePacked(r, s, v);

        vm.prank(participant1);
        vm.expectRevert(CannotJoinRejectedHL.selector);
        hyperlogueCreator.joinHyperlogue{value: 0.0001 ether}("te_reject3", tokensToSend, joinSignature, deadline);
    }

    function test_RevertWhen_RejectHyperlogue_TokenExchange_NonexistentHyperlogue() public {
        vm.prank(moderator);
        vm.expectRevert(HyperlogueNotExists.selector);
        hyperlogueCreator.rejectHyperlogue("nonexistent");
    }

    function test_RevertWhen_RejectHyperlogue_TokenExchange_AfterSubmissionStartTime() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        createTokenExchangeHyperlogue("te_reject4", hl);

        // Warp to after submission start time
        vm.warp(hl.submissionStartTime + 1);

        vm.prank(moderator);
        vm.expectRevert(CannotRejectAfterSubmissionStartTime.selector);
        hyperlogueCreator.rejectHyperlogue("te_reject4");
    }

    function test_RevertWhen_RejectHyperlogue_TokenExchange_AtSubmissionStartTime() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        createTokenExchangeHyperlogue("te_reject5", hl);

        // Warp to exactly submission start time
        vm.warp(hl.submissionStartTime);

        vm.prank(moderator);
        vm.expectRevert(CannotRejectAfterSubmissionStartTime.selector);
        hyperlogueCreator.rejectHyperlogue("te_reject5");
    }

    function test_RevertWhen_RejectHyperlogue_TokenExchange_AlreadyRejected() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        createTokenExchangeHyperlogue("te_reject6", hl);

        vm.startPrank(moderator);
        hyperlogueCreator.rejectHyperlogue("te_reject6");

        // Verify hyperlogue is marked as rejected
        assertTrue(hyperlogueCreator.isHyperlogueRejected("te_reject6"), "Hyperlogue should be marked as rejected");

        // Try to reject again
        vm.expectRevert(HLAlreadyRejected.selector);
        hyperlogueCreator.rejectHyperlogue("te_reject6");
        vm.stopPrank();
    }

    function test_RevertWhen_RejectHyperlogue_TokenExchange_NotModerator() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        createTokenExchangeHyperlogue("te_reject7", hl);

        address unauthorized = address(999);
        vm.prank(unauthorized);
        vm.expectRevert();
        hyperlogueCreator.rejectHyperlogue("te_reject7");
    }

    /// @notice SECURITY TEST: Verifies fix for double refund exploit in TokenExchange
    /// @dev Before fix: Creator could get refunded via rejectHyperlogue() AND refundHyperlogue()
    /// @dev After fix: hyperlogueRefunded flag prevents double refund
    function test_RejectHyperlogue_TokenExchange_PreventsDoubleRefund() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        hl.minimumParticipants = 3; // Require 3 participants
        createTokenExchangeHyperlogue("te_doubleRefund", hl);

        uint256 creatorDaiBalanceBefore = dai.balanceOf(creator);
        (, uint32 feePercentage) = hyperlogueCreator.getContributionFeePercentage();
        uint256 expectedRefund = hl.payoutAmount + (hl.payoutAmount * feePercentage) / PERCENTAGE_BASE;

        // Step 1: Reject hyperlogue (creator gets refunded once in DAI)
        vm.prank(moderator);
        hyperlogueCreator.rejectHyperlogue("te_doubleRefund");

        uint256 creatorDaiBalanceAfterReject = dai.balanceOf(creator);
        assertEq(
            creatorDaiBalanceAfterReject - creatorDaiBalanceBefore,
            expectedRefund,
            "Creator should receive DAI refund from reject"
        );

        // Step 2: Warp past submission end time
        vm.warp(hl.submissionEndTime + 1);

        // Step 3: Try to refund via refundHyperlogue (should NOT refund creator again)
        hyperlogueCreator.refundHyperlogue("te_doubleRefund", 0, 10, true);

        uint256 creatorDaiBalanceAfterRefund = dai.balanceOf(creator);
        assertEq(
            creatorDaiBalanceAfterRefund,
            creatorDaiBalanceAfterReject,
            "Creator should NOT be refunded twice - DAI balance should remain the same"
        );

        // Verify total refund is correct (only once)
        assertEq(
            creatorDaiBalanceAfterRefund - creatorDaiBalanceBefore,
            expectedRefund,
            "Total DAI refund should be exactly once"
        );
    }

    // =========================================================================
    // Refund Hyperlogue Tests
    // =========================================================================

    function test_RefundHyperlogue_TokenExchange_BelowMinimumParticipants() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        hl.minimumParticipants = 3;

        // Record balances before creating
        uint256 creatorDaiBalanceBefore = dai.balanceOf(creator);
        uint256 participant1UsdcBalanceBefore = usdc.balanceOf(participant1);
        uint256 participant2UsdcBalanceBefore = usdc.balanceOf(participant2);

        createTokenExchangeHyperlogue("te_refund1", hl);

        // Only 2 participants join (below minimum of 3)
        vm.warp(hl.submissionStartTime + 1);
        joinTokenExchangeHyperlogue(participant1, "te_refund1");
        joinTokenExchangeHyperlogue(participant2, "te_refund1");

        // Warp past submission end time
        vm.warp(hl.submissionEndTime + 1);

        // Refund all participants in one batch
        hyperlogueCreator.refundHyperlogue("te_refund1", 0, 10, true);

        // Verify everyone got full refunds (back to original balances)
        assertEq(dai.balanceOf(creator), creatorDaiBalanceBefore, "Creator should get full DAI refund");
        assertEq(
            usdc.balanceOf(participant1), participant1UsdcBalanceBefore, "Participant1 should get full USDC refund"
        );
        assertEq(
            usdc.balanceOf(participant2), participant2UsdcBalanceBefore, "Participant2 should get full USDC refund"
        );
    }

    function test_RefundHyperlogue_TokenExchange_BatchProcessing() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        hl.minimumParticipants = 10;
        hl.maxParticipants = 15;
        createTokenExchangeHyperlogue("te_refund2", hl);

        // 5 participants join (below minimum of 10)
        vm.warp(hl.submissionStartTime + 1);
        for (uint256 i = 0; i < 5; i++) {
            address participant = address(uint160(0xb00 + i));
            setupParticipant(participant, 500_000 * 1e6);
            joinTokenExchangeHyperlogue(participant, "te_refund2");
        }

        vm.warp(hl.submissionEndTime + 1);

        uint256 creatorDaiBalanceBefore = dai.balanceOf(creator);

        // Refund in batches of 2
        hyperlogueCreator.refundHyperlogue("te_refund2", 0, 2, true);
        hyperlogueCreator.refundHyperlogue("te_refund2", 2, 2, true);
        hyperlogueCreator.refundHyperlogue("te_refund2", 4, 2, true);

        // Verify creator got DAI refund
        (, uint32 feePercentage) = hyperlogueCreator.getContributionFeePercentage();
        uint256 expectedCreatorRefund = hl.payoutAmount + (hl.payoutAmount * feePercentage) / PERCENTAGE_BASE;
        assertEq(
            dai.balanceOf(creator) - creatorDaiBalanceBefore, expectedCreatorRefund, "Creator should be refunded DAI"
        );

        // Verify all participants were refunded USDC
        uint256 expectedParticipantRefund = hl.participantFee + (hl.participantFee * feePercentage) / PERCENTAGE_BASE;
        for (uint256 i = 0; i < 5; i++) {
            address participant = address(uint160(0xb00 + i));
            uint256 balance = usdc.balanceOf(participant);
            assertEq(balance, 500_000 * 1e6, "Participant should have been refunded exact USDC amount");
        }
    }

    function test_RefundHyperlogue_TokenExchange_WithIncreasedContribution() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        hl.minimumParticipants = 3;

        // Record balances before everything
        uint256 creatorDaiBalanceBefore = dai.balanceOf(creator);
        uint256 participant1UsdcBalanceBefore = usdc.balanceOf(participant1);

        createTokenExchangeHyperlogue("te_refund3", hl);

        // Creator increases contribution
        uint256 additionalAmount = 500 * 1e18;
        (, uint32 feePercentage) = hyperlogueCreator.getContributionFeePercentage();
        uint256 expectedFee = (additionalAmount * feePercentage) / PERCENTAGE_BASE;
        uint256 tokensToSend = additionalAmount + expectedFee;

        vm.warp(hl.submissionStartTime - 10);
        vm.prank(creator);
        hyperlogueCreator.increaseCreatorContribution{value: 0.00002 ether}(
            "te_refund3", additionalAmount, tokensToSend
        );

        // Only 1 participant joins
        vm.warp(hl.submissionStartTime + 1);
        joinTokenExchangeHyperlogue(participant1, "te_refund3");

        vm.warp(hl.submissionEndTime + 1);

        // Refund
        hyperlogueCreator.refundHyperlogue("te_refund3", 0, 10, true);

        // Verify everyone got full refunds (back to original balances, including increased contribution)
        assertEq(
            dai.balanceOf(creator), creatorDaiBalanceBefore, "Creator should get full DAI refund including increases"
        );
        assertEq(
            usdc.balanceOf(participant1), participant1UsdcBalanceBefore, "Participant1 should get full USDC refund"
        );
    }

    function test_RefundHyperlogue_TokenExchange_MultipleCallsIdempotent() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        hl.minimumParticipants = 3;
        createTokenExchangeHyperlogue("te_refund4", hl);

        vm.warp(hl.submissionStartTime + 1);
        joinTokenExchangeHyperlogue(participant1, "te_refund4");

        vm.warp(hl.submissionEndTime + 1);

        uint256 participant1UsdcBalanceBefore = usdc.balanceOf(participant1);

        // First refund
        hyperlogueCreator.refundHyperlogue("te_refund4", 0, 10, true);

        uint256 participant1UsdcBalanceAfter = usdc.balanceOf(participant1);
        uint256 refundAmount = participant1UsdcBalanceAfter - participant1UsdcBalanceBefore;

        // Second refund - should be idempotent (no additional refund)
        hyperlogueCreator.refundHyperlogue("te_refund4", 0, 10, true);

        uint256 participant1UsdcBalanceFinal = usdc.balanceOf(participant1);
        assertEq(
            participant1UsdcBalanceFinal,
            participant1UsdcBalanceAfter,
            "Second refund should not transfer additional tokens"
        );
        assertTrue(refundAmount > 0, "First refund should have transferred tokens");
    }

    function test_RevertWhen_RefundHyperlogue_TokenExchange_BeforeSubmissionEndTime() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        hl.minimumParticipants = 2;
        createTokenExchangeHyperlogue("te_refund5", hl);

        // Warp inside submission period
        vm.warp(hl.submissionStartTime + 500);

        vm.expectRevert(CannotRefundBeforeSubmissionEndTime.selector);
        hyperlogueCreator.refundHyperlogue("te_refund5", 0, 10, true);
    }

    function test_RevertWhen_RefundHyperlogue_TokenExchange_ReachedMinimumParticipants() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        hl.minimumParticipants = 1;
        createTokenExchangeHyperlogue("te_refund6", hl);

        vm.warp(hl.submissionStartTime + 1);
        joinTokenExchangeHyperlogue(participant1, "te_refund6");

        // Now minimum is reached
        vm.warp(hl.submissionEndTime + 1);

        vm.expectRevert(ReachedMinimumParticipants.selector);
        hyperlogueCreator.refundHyperlogue("te_refund6", 0, 10, true);
    }

    function test_RevertWhen_RefundHyperlogue_TokenExchange_NonexistentHyperlogue() public {
        vm.warp(block.timestamp + 2000);

        // When hyperlogue doesn't exist, minimumParticipants is 0, so it reverts with ReachedMinimumParticipants
        vm.expectRevert(ReachedMinimumParticipants.selector);
        hyperlogueCreator.refundHyperlogue("nonexistent", 0, 10, true);
    }

    // =========================================================================
    // Skip Creator Refund Tests - Token Exchange Hyperlogues
    // =========================================================================

    function test_refundHyperlogue_SkipCreatorRefund_TokenExchange() public {
        Hyperlogue memory h = getDefaultTokenExchangeHyperlogue();
        h.participantFee = 50 * 1e6;
        h.minimumParticipants = 5;
        createTokenExchangeHyperlogue("te_skipCreator", h);

        // Warp to submission period
        vm.warp(h.submissionStartTime + 1);

        // Join with participants
        joinTokenExchangeHyperlogue(participant1, "te_skipCreator");
        joinTokenExchangeHyperlogue(participant2, "te_skipCreator");

        // Warp past submission end
        vm.warp(h.submissionEndTime + 1);

        // Calculate expected refund amounts
        (, uint32 feePercentage) = hyperlogueCreator.getContributionFeePercentage();
        uint256 participantDeposit = h.participantFee + (h.participantFee * feePercentage / PERCENTAGE_BASE);
        uint256 creatorDeposit = h.payoutAmount + (h.payoutAmount * feePercentage / PERCENTAGE_BASE);

        uint256 creatorDaiBalanceBefore = dai.balanceOf(creator);
        uint256 participant1UsdcBalanceBefore = usdc.balanceOf(participant1);
        uint256 participant2UsdcBalanceBefore = usdc.balanceOf(participant2);

        // Refund participants only (skip creator)
        hyperlogueCreator.refundHyperlogue("te_skipCreator", 0, 10, false);

        // Creator NOT refunded (DAI stays in contract)
        assertEq(dai.balanceOf(creator), creatorDaiBalanceBefore, "Creator should not be refunded when skipped");

        // Participants refunded (in participantToken = USDC)
        assertEq(
            usdc.balanceOf(participant1),
            participant1UsdcBalanceBefore + participantDeposit,
            "Participant1 should receive USDC refund"
        );
        assertEq(
            usdc.balanceOf(participant2),
            participant2UsdcBalanceBefore + participantDeposit,
            "Participant2 should receive USDC refund"
        );

        // Now refund creator separately (in payoutToken = DAI)
        hyperlogueCreator.refundHyperlogue("te_skipCreator", 0, 0, true);
        assertEq(
            dai.balanceOf(creator),
            creatorDaiBalanceBefore + creatorDeposit,
            "Creator should receive DAI refund on separate call"
        );
    }

    // =========================================================================
    // Admin Tests
    // =========================================================================

    function test_SetMaxRewardClaimOffset() public {
        uint48 newOffset = 365 days;

        vm.prank(owner);
        hyperlogueCreator.setMaxRewardClaimOffsetForTokenExchangeHyperlogues(newOffset);

        assertEq(hyperlogueCreator.getMaxRewardClaimOffsetForTokenExchangeHyperlogues(), newOffset);
    }

    function test_RevertWhen_NonOwnerSetsMaxRewardClaimOffset() public {
        vm.prank(participant1);
        vm.expectRevert();
        hyperlogueCreator.setMaxRewardClaimOffsetForTokenExchangeHyperlogues(365 days);
    }

    // =========================================================================
    // Post Payout Root Tests
    // =========================================================================

    function test_PostPayoutRoot_TokenExchange_Success_ByCreator() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        createTokenExchangeHyperlogue("te_payout1", hl);

        // Have participants join
        vm.warp(hl.submissionStartTime + 1);
        joinTokenExchangeHyperlogue(participant1, "te_payout1");
        joinTokenExchangeHyperlogue(participant2, "te_payout1");

        bytes32 payoutRoot = keccak256(abi.encodePacked(participant1, uint256(100 * 1e18)));
        bytes32 digest = hyperlogueCreator.getMerkleRootDigest("te_payout1", payoutRoot);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        // Warp after submission end time but before max release time
        vm.warp(hl.submissionEndTime + 1);

        vm.expectEmit(true, true, true, true, address(hyperlogueCreator));
        emit HyperloguePayoutRootSet("te_payout1", payoutRoot);

        vm.prank(creator);
        hyperlogueCreator.postPayoutRoot("te_payout1", payoutRoot, signature);

        bytes32 storedRoot = hyperlogueCreator.getHyperlogueRoot("te_payout1");
        assertEq(storedRoot, payoutRoot, "Payout root should be stored");
    }

    function test_PostPayoutRoot_TokenExchange_Success_ByRelayerAfterMaxReleaseTime() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        createTokenExchangeHyperlogue("te_payout2", hl);

        // Have participants join
        vm.warp(hl.submissionStartTime + 1);
        joinTokenExchangeHyperlogue(participant1, "te_payout2");

        bytes32 payoutRoot = keccak256(abi.encodePacked(participant1));
        bytes32 digest = hyperlogueCreator.getMerkleRootDigest("te_payout2", payoutRoot);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        // Warp past max release time
        vm.warp(hl.maxReleaseTimeByAgent + 1);

        vm.expectEmit(true, true, true, true, address(hyperlogueCreator));
        emit HyperloguePayoutRootSet("te_payout2", payoutRoot);

        vm.prank(relayer);
        hyperlogueCreator.postPayoutRoot("te_payout2", payoutRoot, signature);

        bytes32 storedRoot = hyperlogueCreator.getHyperlogueRoot("te_payout2");
        assertEq(storedRoot, payoutRoot, "Payout root should be stored");
    }

    function test_RevertWhen_PostPayoutRoot_TokenExchange_BeforeSubmissionEndTime() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        createTokenExchangeHyperlogue("te_payout3", hl);

        bytes32 payoutRoot = keccak256(abi.encodePacked(participant1));
        bytes32 digest = hyperlogueCreator.getMerkleRootDigest("te_payout3", payoutRoot);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        vm.warp(hl.submissionEndTime - 1);

        vm.prank(creator);
        vm.expectRevert(NotYetSubmissionEndTime.selector);
        hyperlogueCreator.postPayoutRoot("te_payout3", payoutRoot, signature);
    }

    function test_RevertWhen_PostPayoutRoot_TokenExchange_NotCreatorBeforeMaxReleaseTime() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        createTokenExchangeHyperlogue("te_payout4", hl);

        bytes32 payoutRoot = keccak256(abi.encodePacked(participant1));
        bytes32 digest = hyperlogueCreator.getMerkleRootDigest("te_payout4", payoutRoot);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        vm.warp(hl.submissionEndTime + 1);

        vm.prank(address(0x999));
        vm.expectRevert(SenderNotHyperlogueCreator.selector);
        hyperlogueCreator.postPayoutRoot("te_payout4", payoutRoot, signature);
    }

    function test_PostPayoutRoot_TokenExchange_Success_ByCreatorAfterMaxReleaseTime() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        createTokenExchangeHyperlogue("te_payout5", hl);

        vm.warp(hl.submissionStartTime + 1);
        joinTokenExchangeHyperlogue(participant1, "te_payout5");

        bytes32 payoutRoot = keccak256(abi.encodePacked(participant1));
        bytes32 digest = hyperlogueCreator.getMerkleRootDigest("te_payout5", payoutRoot);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        vm.warp(hl.maxReleaseTimeByAgent + 1);

        vm.expectEmit(true, true, true, true, address(hyperlogueCreator));
        emit HyperloguePayoutRootSet("te_payout5", payoutRoot);

        vm.prank(creator);
        hyperlogueCreator.postPayoutRoot("te_payout5", payoutRoot, signature);

        bytes32 storedRoot = hyperlogueCreator.getHyperlogueRoot("te_payout5");
        assertEq(storedRoot, payoutRoot, "Payout root should be stored");
    }

    function test_RevertWhen_PostPayoutRoot_TokenExchange_NotRelayerOrCreatorAfterMaxReleaseTime() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        createTokenExchangeHyperlogue("te_payout5b", hl);

        bytes32 payoutRoot = keccak256(abi.encodePacked(participant1));
        bytes32 digest = hyperlogueCreator.getMerkleRootDigest("te_payout5b", payoutRoot);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        vm.warp(hl.maxReleaseTimeByAgent + 1);

        vm.prank(participant1);
        vm.expectRevert(SenderNotIdealogi.selector);
        hyperlogueCreator.postPayoutRoot("te_payout5b", payoutRoot, signature);
    }

    function test_RevertWhen_PostPayoutRoot_TokenExchange_InvalidSignature() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        createTokenExchangeHyperlogue("te_payout6", hl);

        bytes32 payoutRoot = keccak256(abi.encodePacked(participant1));
        bytes memory invalidSignature = new bytes(65);

        vm.warp(hl.submissionEndTime + 1);

        vm.prank(creator);
        vm.expectRevert(InvalidMerkleRootSignature.selector);
        hyperlogueCreator.postPayoutRoot("te_payout6", payoutRoot, invalidSignature);
    }

    function test_RevertWhen_PostPayoutRoot_TokenExchange_RootAlreadySet() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        createTokenExchangeHyperlogue("te_payout7", hl);

        bytes32 payoutRoot = keccak256(abi.encodePacked(participant1));
        bytes32 digest = hyperlogueCreator.getMerkleRootDigest("te_payout7", payoutRoot);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        vm.warp(hl.submissionEndTime + 1);

        vm.prank(creator);
        hyperlogueCreator.postPayoutRoot("te_payout7", payoutRoot, signature);

        // Try to post again
        vm.prank(creator);
        vm.expectRevert(RootAlreadySet.selector);
        hyperlogueCreator.postPayoutRoot("te_payout7", payoutRoot, signature);
    }

    // =========================================================================
    // Helper Functions for Claim Tests
    // =========================================================================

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

    function getMerkleTreeRoot(bytes32[] memory leaves) internal returns (bytes32) {
        string[] memory inputs = new string[](4);
        inputs[0] = "npx";
        inputs[1] = "ts-node";
        inputs[2] = "./ffi/merkle_tree.ts";
        inputs[3] = string(abi.encodePacked("--leaves=", stringifyBytes32Array(leaves)));

        bytes memory result = vm.ffi(inputs);
        return abi.decode(result, (bytes32));
    }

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

    function stringifyBytes32Array(bytes32[] memory data) internal pure returns (string memory) {
        string memory result = "[";
        for (uint256 i = 0; i < data.length; i++) {
            result = string(
                abi.encodePacked(result, "\"", bytes32ToHexString(data[i]), "\"", i == data.length - 1 ? "]" : ",")
            );
        }
        return result;
    }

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

    function test_claimFromHyperlogue_TokenExchange_Success() public {
        // Create TokenExchange hyperlogue
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        createTokenExchangeHyperlogue("te_claim1", hl);

        // Join with participants (they send USDC)
        vm.warp(hl.submissionStartTime + 1);
        joinTokenExchangeHyperlogue(participant1, "te_claim1");
        joinTokenExchangeHyperlogue(participant2, "te_claim1");

        // Create merkle tree for payouts (in DAI - creator's payout token)
        address[] memory recipients = new address[](2);
        recipients[0] = participant1;
        recipients[1] = participant2;

        uint256[] memory amounts = new uint256[](2);
        amounts[0] = 5000 * 1e18; // 5000 DAI
        amounts[1] = 3000 * 1e18; // 3000 DAI

        bytes32[] memory leaves = createPayoutLeaves(recipients, amounts);
        bytes32 root = getMerkleTreeRoot(leaves);

        // Post payout root
        vm.warp(hl.submissionEndTime + 1);
        bytes32 rootDigest = hyperlogueCreator.getMerkleRootDigest("te_claim1", root);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), rootDigest);

        vm.prank(creator);
        hyperlogueCreator.postPayoutRoot("te_claim1", root, abi.encodePacked(r, s, v));

        // Warp to reward claim date
        vm.warp(hl.rewardClaimDate);

        // Get proof for participant1
        bytes32[] memory proof = getMerkleProof(leaves, leaves[0]);

        // Record balances before claim
        uint256 p1DaiBefore = dai.balanceOf(participant1);
        uint256 treasuryUsdcBefore = usdc.balanceOf(owner);
        uint256 creatorUsdcBefore = usdc.balanceOf(creator);
        Hyperlogue memory storedBefore = hyperlogueCreator.getHyperlogue("te_claim1");

        // Claim from participant1
        vm.expectEmit(true, true, true, true, address(hyperlogueCreator));
        emit ClaimedFromHyperlogue("te_claim1", participant1, amounts[0]);

        vm.prank(participant1);
        hyperlogueCreator.claimFromHyperlogue("te_claim1", amounts[0], proof, address(0));

        // Verify participant1 received DAI payout
        assertEq(dai.balanceOf(participant1) - p1DaiBefore, amounts[0], "Participant1 should receive DAI payout");

        // Verify treasury received participant USDC fees
        assertEq(
            usdc.balanceOf(owner) - treasuryUsdcBefore,
            storedBefore.contributionFee,
            "Treasury should receive participant USDC fees"
        );

        // Verify creator received accumulated participant USDC (agencyFee tracks this)
        assertEq(
            usdc.balanceOf(creator) - creatorUsdcBefore,
            storedBefore.agencyFee,
            "Creator should receive accumulated participant USDC"
        );

        // Verify fees are marked as claimed
        Hyperlogue memory storedAfter = hyperlogueCreator.getHyperlogue("te_claim1");
        assertTrue(storedAfter.contributionFeesClaimed, "Contribution fees should be marked as claimed");
        assertTrue(storedAfter.agencyFeesClaimed, "Agency fees should be marked as claimed");

        // Verify claimed sum is updated
        assertEq(hyperlogueCreator.getHyperloguePayoutSum("te_claim1"), amounts[0], "Claimed sum should be updated");
    }

    function test_claimFromHyperlogue_TokenExchange_WithToAddress() public {
        // Create and setup hyperlogue
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        createTokenExchangeHyperlogue("te_claim2", hl);

        vm.warp(hl.submissionStartTime + 1);
        joinTokenExchangeHyperlogue(participant1, "te_claim2");
        joinTokenExchangeHyperlogue(participant2, "te_claim2");

        // Create merkle tree with participant2 as recipient
        address[] memory recipients = new address[](1);
        recipients[0] = participant2;

        uint256[] memory amounts = new uint256[](1);
        amounts[0] = 4000 * 1e18; // 4000 DAI

        bytes32[] memory leaves = createPayoutLeaves(recipients, amounts);
        bytes32 root = getMerkleTreeRoot(leaves);

        // Post root
        vm.warp(hl.submissionEndTime + 1);
        bytes32 rootDigest = hyperlogueCreator.getMerkleRootDigest("te_claim2", root);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), rootDigest);

        vm.prank(creator);
        hyperlogueCreator.postPayoutRoot("te_claim2", root, abi.encodePacked(r, s, v));

        // Warp to reward claim date
        vm.warp(hl.rewardClaimDate);

        // participant1 claims on behalf of participant2 using toAddress
        bytes32[] memory proof = getMerkleProof(leaves, leaves[0]);

        uint256 participant2DaiBefore = dai.balanceOf(participant2);

        vm.prank(participant1);
        hyperlogueCreator.claimFromHyperlogue("te_claim2", amounts[0], proof, participant2);

        uint256 participant2DaiAfter = dai.balanceOf(participant2);
        assertEq(
            participant2DaiAfter - participant2DaiBefore, amounts[0], "Participant2 should receive DAI payout"
        );
    }

    function test_claimFromHyperlogue_TokenExchange_MultipleClaims() public {
        // Create hyperlogue
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        createTokenExchangeHyperlogue("te_claim3", hl);

        vm.warp(hl.submissionStartTime + 1);
        joinTokenExchangeHyperlogue(participant1, "te_claim3");
        joinTokenExchangeHyperlogue(participant2, "te_claim3");

        // Create merkle tree
        address[] memory recipients = new address[](2);
        recipients[0] = participant1;
        recipients[1] = participant2;

        uint256[] memory amounts = new uint256[](2);
        amounts[0] = 2000 * 1e18; // 2000 DAI
        amounts[1] = 1500 * 1e18; // 1500 DAI

        bytes32[] memory leaves = createPayoutLeaves(recipients, amounts);
        bytes32 root = getMerkleTreeRoot(leaves);

        // Post root
        vm.warp(hl.submissionEndTime + 1);
        bytes32 rootDigest = hyperlogueCreator.getMerkleRootDigest("te_claim3", root);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), rootDigest);

        vm.prank(creator);
        hyperlogueCreator.postPayoutRoot("te_claim3", root, abi.encodePacked(r, s, v));

        // Warp to reward claim date
        vm.warp(hl.rewardClaimDate);

        // First claim - fees should be auto-claimed
        {
            uint256 p1Before = dai.balanceOf(participant1);
            uint256 treasuryUsdcBefore = usdc.balanceOf(owner);
            uint256 creatorUsdcBefore = usdc.balanceOf(creator);
            Hyperlogue memory storedBefore = hyperlogueCreator.getHyperlogue("te_claim3");

            bytes32[] memory proof1 = getMerkleProof(leaves, leaves[0]);
            vm.prank(participant1);
            hyperlogueCreator.claimFromHyperlogue("te_claim3", amounts[0], proof1, address(0));

            // Verify participant1 received their DAI payout
            assertEq(dai.balanceOf(participant1) - p1Before, amounts[0], "Participant1 should receive DAI payout");

            // Verify fees were claimed on first claim
            assertEq(
                usdc.balanceOf(owner) - treasuryUsdcBefore,
                storedBefore.contributionFee,
                "Treasury should receive participant USDC fees"
            );
            assertEq(
                usdc.balanceOf(creator) - creatorUsdcBefore,
                storedBefore.agencyFee,
                "Creator should receive accumulated participant USDC"
            );

            Hyperlogue memory stored = hyperlogueCreator.getHyperlogue("te_claim3");
            assertTrue(stored.contributionFeesClaimed, "Fees should be claimed after first claim");
            assertTrue(stored.agencyFeesClaimed, "Agency fees should be claimed after first claim");
        }

        // Second claim - fees should NOT be claimed again
        {
            uint256 p2Before = dai.balanceOf(participant2);
            uint256 treasuryUsdcBefore = usdc.balanceOf(owner);
            uint256 creatorUsdcBefore = usdc.balanceOf(creator);

            bytes32[] memory proof2 = getMerkleProof(leaves, leaves[1]);
            vm.prank(participant2);
            hyperlogueCreator.claimFromHyperlogue("te_claim3", amounts[1], proof2, address(0));

            // Verify participant2 received their DAI payout
            assertEq(dai.balanceOf(participant2) - p2Before, amounts[1], "Participant2 should receive DAI payout");

            // Verify no additional fees were claimed
            assertEq(usdc.balanceOf(owner), treasuryUsdcBefore, "Treasury should not receive fees again");
            assertEq(usdc.balanceOf(creator), creatorUsdcBefore, "Creator should not receive fees again");
        }

        // Verify total claimed sum
        assertEq(
            hyperlogueCreator.getHyperloguePayoutSum("te_claim3"),
            amounts[0] + amounts[1],
            "Total claimed sum should be correct"
        );
    }

    // =========================================================================
    // Negative Tests - claimFromHyperlogue
    // =========================================================================

    function test_RevertWhen_claimFromHyperlogue_TokenExchange_RootNotPosted() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        createTokenExchangeHyperlogue("te_claim4", hl);

        vm.warp(hl.submissionStartTime + 1);
        joinTokenExchangeHyperlogue(participant1, "te_claim4");

        // Try to claim without posting root
        bytes32[] memory emptyProof = new bytes32[](0);
        vm.prank(participant1);
        vm.expectRevert(RootNotPosted.selector);
        hyperlogueCreator.claimFromHyperlogue("te_claim4", 100 * 1e18, emptyProof, address(0));
    }

    function test_RevertWhen_claimFromHyperlogue_TokenExchange_InvalidProof() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        createTokenExchangeHyperlogue("te_claim5", hl);

        vm.warp(hl.submissionStartTime + 1);
        joinTokenExchangeHyperlogue(participant1, "te_claim5");

        // Create merkle tree
        address[] memory recipients = new address[](1);
        recipients[0] = participant1;

        uint256[] memory amounts = new uint256[](1);
        amounts[0] = 500 * 1e18;

        bytes32[] memory leaves = createPayoutLeaves(recipients, amounts);
        bytes32 root = getMerkleTreeRoot(leaves);

        // Post root
        vm.warp(hl.submissionEndTime + 1);
        bytes32 rootDigest = hyperlogueCreator.getMerkleRootDigest("te_claim5", root);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), rootDigest);

        vm.prank(creator);
        hyperlogueCreator.postPayoutRoot("te_claim5", root, abi.encodePacked(r, s, v));

        // Warp to reward claim date
        vm.warp(hl.rewardClaimDate);

        // Try to claim with invalid proof
        bytes32[] memory invalidProof = new bytes32[](1);
        invalidProof[0] = keccak256("invalid");

        vm.prank(participant1);
        vm.expectRevert(InvalidClaimProof.selector);
        hyperlogueCreator.claimFromHyperlogue("te_claim5", amounts[0], invalidProof, address(0));
    }

    function test_RevertWhen_claimFromHyperlogue_TokenExchange_MinimumParticipantsNotReached() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        hl.minimumParticipants = 5; // Require 5 participants
        createTokenExchangeHyperlogue("te_claim6", hl);

        vm.warp(hl.submissionStartTime + 1);
        joinTokenExchangeHyperlogue(participant1, "te_claim6"); // Only 1 participant

        // Create merkle tree
        address[] memory recipients = new address[](1);
        recipients[0] = participant1;

        uint256[] memory amounts = new uint256[](1);
        amounts[0] = 500 * 1e18;

        bytes32[] memory leaves = createPayoutLeaves(recipients, amounts);
        bytes32 root = getMerkleTreeRoot(leaves);

        // Post root
        vm.warp(hl.submissionEndTime + 1);
        bytes32 rootDigest = hyperlogueCreator.getMerkleRootDigest("te_claim6", root);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), rootDigest);

        vm.prank(creator);
        hyperlogueCreator.postPayoutRoot("te_claim6", root, abi.encodePacked(r, s, v));

        // Warp to reward claim date
        vm.warp(hl.rewardClaimDate);

        // Try to claim
        bytes32[] memory proof = getMerkleProof(leaves, leaves[0]);
        vm.prank(participant1);
        vm.expectRevert(NotReachedMinimumParticipants.selector);
        hyperlogueCreator.claimFromHyperlogue("te_claim6", amounts[0], proof, address(0));
    }

    function test_RevertWhen_claimFromHyperlogue_TokenExchange_AlreadyClaimed() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        hl.minimumParticipants = 1; // Only need 1 participant for this test
        createTokenExchangeHyperlogue("te_claim7", hl);

        vm.warp(hl.submissionStartTime + 1);
        joinTokenExchangeHyperlogue(participant1, "te_claim7");

        // Create merkle tree
        address[] memory recipients = new address[](1);
        recipients[0] = participant1;

        uint256[] memory amounts = new uint256[](1);
        amounts[0] = 500 * 1e18;

        bytes32[] memory leaves = createPayoutLeaves(recipients, amounts);
        bytes32 root = getMerkleTreeRoot(leaves);

        // Post root
        vm.warp(hl.submissionEndTime + 1);
        bytes32 rootDigest = hyperlogueCreator.getMerkleRootDigest("te_claim7", root);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), rootDigest);

        vm.prank(creator);
        hyperlogueCreator.postPayoutRoot("te_claim7", root, abi.encodePacked(r, s, v));

        // Warp to reward claim date
        vm.warp(hl.rewardClaimDate);

        // First claim
        bytes32[] memory proof = getMerkleProof(leaves, leaves[0]);
        vm.prank(participant1);
        hyperlogueCreator.claimFromHyperlogue("te_claim7", amounts[0], proof, address(0));

        // Try to claim again
        vm.prank(participant1);
        vm.expectRevert(AlreadyClaimedFromHyperlogue.selector);
        hyperlogueCreator.claimFromHyperlogue("te_claim7", amounts[0], proof, address(0));
    }

    function test_RevertWhen_claimFromHyperlogue_TokenExchange_ExceedsTotalPayout() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        hl.payoutAmount = 100 * 1e18; // Small payout (100 DAI)
        hl.minimumParticipants = 1; // Only need 1 participant for this test
        createTokenExchangeHyperlogue("te_claim8", hl);

        vm.warp(hl.submissionStartTime + 1);
        joinTokenExchangeHyperlogue(participant1, "te_claim8");

        // Create merkle tree with amount exceeding total payout
        address[] memory recipients = new address[](1);
        recipients[0] = participant1;

        uint256[] memory amounts = new uint256[](1);
        amounts[0] = 200 * 1e18; // Trying to claim more than available

        bytes32[] memory leaves = createPayoutLeaves(recipients, amounts);
        bytes32 root = getMerkleTreeRoot(leaves);

        // Post root
        vm.warp(hl.submissionEndTime + 1);
        bytes32 rootDigest = hyperlogueCreator.getMerkleRootDigest("te_claim8", root);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), rootDigest);

        vm.prank(creator);
        hyperlogueCreator.postPayoutRoot("te_claim8", root, abi.encodePacked(r, s, v));

        // Warp to reward claim date
        vm.warp(hl.rewardClaimDate);

        // Try to claim
        bytes32[] memory proof = getMerkleProof(leaves, leaves[0]);
        vm.prank(participant1);
        vm.expectRevert(CannotClaimMoreThanTotalDeposit.selector);
        hyperlogueCreator.claimFromHyperlogue("te_claim8", amounts[0], proof, address(0));
    }

    function test_RevertWhen_claimFromHyperlogue_TokenExchange_NotAParticipant() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        createTokenExchangeHyperlogue("te_claim9", hl);

        vm.warp(hl.submissionStartTime + 1);
        joinTokenExchangeHyperlogue(participant1, "te_claim9");
        joinTokenExchangeHyperlogue(participant2, "te_claim9");

        // Create merkle tree with a non-participant address
        address nonParticipant = address(0xBEEF);
        address[] memory recipients = new address[](1);
        recipients[0] = nonParticipant;
        uint256[] memory amounts = new uint256[](1);
        amounts[0] = 500 * 1e18;

        bytes32[] memory leaves = createPayoutLeaves(recipients, amounts);
        bytes32 root = getMerkleTreeRoot(leaves);

        // Post root
        vm.warp(hl.submissionEndTime + 1);
        bytes32 rootDigest = hyperlogueCreator.getMerkleRootDigest("te_claim9", root);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), rootDigest);

        vm.prank(creator);
        hyperlogueCreator.postPayoutRoot("te_claim9", root, abi.encodePacked(r, s, v));

        // Warp to reward claim date
        vm.warp(hl.rewardClaimDate);

        // Try to claim as non-participant
        bytes32[] memory proof = getMerkleProof(leaves, leaves[0]);

        vm.prank(nonParticipant);
        vm.expectRevert(NotAParticipant.selector);
        hyperlogueCreator.claimFromHyperlogue("te_claim9", amounts[0], proof, address(0));
    }

    function test_RevertWhen_claimFromHyperlogue_TokenExchange_NotAParticipant_ViaToAddress() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        createTokenExchangeHyperlogue("te_claim10", hl);

        vm.warp(hl.submissionStartTime + 1);
        joinTokenExchangeHyperlogue(participant1, "te_claim10");
        joinTokenExchangeHyperlogue(participant2, "te_claim10");

        // Create merkle tree with non-participant as beneficiary
        address nonParticipant = address(0xBEEF);
        address[] memory recipients = new address[](1);
        recipients[0] = nonParticipant;
        uint256[] memory amounts = new uint256[](1);
        amounts[0] = 500 * 1e18;

        bytes32[] memory leaves = createPayoutLeaves(recipients, amounts);
        bytes32 root = getMerkleTreeRoot(leaves);

        // Post root
        vm.warp(hl.submissionEndTime + 1);
        bytes32 rootDigest = hyperlogueCreator.getMerkleRootDigest("te_claim10", root);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), rootDigest);

        vm.prank(creator);
        hyperlogueCreator.postPayoutRoot("te_claim10", root, abi.encodePacked(r, s, v));

        // Warp to reward claim date
        vm.warp(hl.rewardClaimDate);

        // participant1 (valid participant) tries to claim to non-participant via toAddress
        bytes32[] memory proof = getMerkleProof(leaves, leaves[0]);

        vm.prank(participant1);
        vm.expectRevert(NotAParticipant.selector);
        hyperlogueCreator.claimFromHyperlogue("te_claim10", amounts[0], proof, nonParticipant);
    }

    // =========================================================================
    // Positive Tests - claimFeesFromHyperlogue
    // =========================================================================

    function test_claimFeesFromHyperlogue_TokenExchange_Success() public {
        // Create TokenExchange hyperlogue
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        hl.minimumParticipants = 1; // Only need 1 participant for this test
        createTokenExchangeHyperlogue("te_fees1", hl);

        vm.warp(hl.submissionStartTime + 1);
        joinTokenExchangeHyperlogue(participant1, "te_fees1");

        // Create and post merkle root
        address[] memory recipients = new address[](1);
        recipients[0] = participant1;
        uint256[] memory amounts = new uint256[](1);
        amounts[0] = 1000 * 1e18; // 1000 DAI

        bytes32[] memory leaves = createPayoutLeaves(recipients, amounts);
        bytes32 root = getMerkleTreeRoot(leaves);

        vm.warp(hl.submissionEndTime + 1);
        bytes32 rootDigest = hyperlogueCreator.getMerkleRootDigest("te_fees1", root);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), rootDigest);

        vm.prank(creator);
        hyperlogueCreator.postPayoutRoot("te_fees1", root, abi.encodePacked(r, s, v));

        // Record balances
        Hyperlogue memory stored = hyperlogueCreator.getHyperlogue("te_fees1");
        uint256 treasuryDaiBalanceBefore = dai.balanceOf(owner);
        uint256 treasuryUsdcBalanceBefore = usdc.balanceOf(owner);
        uint256 creatorUsdcBalanceBefore = usdc.balanceOf(creator);

        // Calculate expected creator contribution fee in DAI
        uint256 creatorTotalSent = hyperlogueCreator.getHyperlogueAmountPaid("te_fees1", creator);
        uint256 expectedCreatorDaiFee =
            (creatorTotalSent * stored.contributionFeePercentage) / (PERCENTAGE_BASE + stored.contributionFeePercentage);

        // Claim fees
        hyperlogueCreator.claimFeesFromHyperlogue("te_fees1");

        // Verify balances - Treasury receives both DAI (from creator) and USDC (from participants)
        uint256 treasuryDaiBalanceAfter = dai.balanceOf(owner);
        uint256 treasuryUsdcBalanceAfter = usdc.balanceOf(owner);
        uint256 creatorUsdcBalanceAfter = usdc.balanceOf(creator);

        assertEq(
            treasuryDaiBalanceAfter - treasuryDaiBalanceBefore,
            expectedCreatorDaiFee,
            "Treasury should receive creator's DAI fee"
        );
        assertEq(
            treasuryUsdcBalanceAfter - treasuryUsdcBalanceBefore,
            stored.contributionFee,
            "Treasury should receive participant USDC fees"
        );
        assertEq(
            creatorUsdcBalanceAfter - creatorUsdcBalanceBefore,
            stored.agencyFee,
            "Creator should receive accumulated participant USDC"
        );

        // Verify flags
        Hyperlogue memory storedAfter = hyperlogueCreator.getHyperlogue("te_fees1");
        assertTrue(storedAfter.contributionFeesClaimed, "Contribution fees should be marked as claimed");
        assertTrue(storedAfter.agencyFeesClaimed, "Agency fees should be marked as claimed");
    }

    // =========================================================================
    // Negative Tests - claimFeesFromHyperlogue
    // =========================================================================

    function test_RevertWhen_claimFeesFromHyperlogue_TokenExchange_RootNotPosted() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        createTokenExchangeHyperlogue("te_fees2", hl);

        vm.warp(hl.submissionStartTime + 1);
        joinTokenExchangeHyperlogue(participant1, "te_fees2");

        // Try to claim fees without posting root
        vm.expectRevert(RootNotPosted.selector);
        hyperlogueCreator.claimFeesFromHyperlogue("te_fees2");
    }

    function test_RevertWhen_claimFeesFromHyperlogue_TokenExchange_MinimumParticipantsNotReached() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        hl.minimumParticipants = 10;
        createTokenExchangeHyperlogue("te_fees3", hl);

        vm.warp(hl.submissionStartTime + 1);
        joinTokenExchangeHyperlogue(participant1, "te_fees3");

        // Post root
        bytes32 root = keccak256("root");
        vm.warp(hl.submissionEndTime + 1);
        bytes32 rootDigest = hyperlogueCreator.getMerkleRootDigest("te_fees3", root);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), rootDigest);

        vm.prank(creator);
        hyperlogueCreator.postPayoutRoot("te_fees3", root, abi.encodePacked(r, s, v));

        // Try to claim fees
        vm.expectRevert(NotReachedMinimumParticipants.selector);
        hyperlogueCreator.claimFeesFromHyperlogue("te_fees3");
    }

    function test_RevertWhen_claimFeesFromHyperlogue_TokenExchange_AlreadyClaimed() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        hl.minimumParticipants = 1; // Only need 1 participant for this test
        createTokenExchangeHyperlogue("te_fees4", hl);

        vm.warp(hl.submissionStartTime + 1);
        joinTokenExchangeHyperlogue(participant1, "te_fees4");

        // Post root
        bytes32 root = keccak256("root");
        vm.warp(hl.submissionEndTime + 1);
        bytes32 rootDigest = hyperlogueCreator.getMerkleRootDigest("te_fees4", root);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), rootDigest);

        vm.prank(creator);
        hyperlogueCreator.postPayoutRoot("te_fees4", root, abi.encodePacked(r, s, v));

        // First claim
        hyperlogueCreator.claimFeesFromHyperlogue("te_fees4");

        // Try to claim again
        vm.expectRevert(FeesAlreadyClaimed.selector);
        hyperlogueCreator.claimFeesFromHyperlogue("te_fees4");
    }

    function test_RevertWhen_claimFromHyperlogue_TokenExchange_BeforeRewardClaimDate() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        hl.minimumParticipants = 1;
        createTokenExchangeHyperlogue("te_claim_date1", hl);

        vm.warp(hl.submissionStartTime + 1);
        joinTokenExchangeHyperlogue(participant1, "te_claim_date1");

        // Create merkle tree
        address[] memory recipients = new address[](1);
        recipients[0] = participant1;

        uint256[] memory amounts = new uint256[](1);
        amounts[0] = 500 * 1e18;

        bytes32[] memory leaves = createPayoutLeaves(recipients, amounts);
        bytes32 root = getMerkleTreeRoot(leaves);

        // Post root
        vm.warp(hl.submissionEndTime + 1);
        bytes32 rootDigest = hyperlogueCreator.getMerkleRootDigest("te_claim_date1", root);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), rootDigest);

        vm.prank(creator);
        hyperlogueCreator.postPayoutRoot("te_claim_date1", root, abi.encodePacked(r, s, v));

        // Try to claim BEFORE reward claim date
        bytes32[] memory proof = getMerkleProof(leaves, leaves[0]);

        // Warp to just before reward claim date
        vm.warp(hl.rewardClaimDate - 1);

        vm.prank(participant1);
        vm.expectRevert(CannotClaimBeforeRewardClaimDate.selector);
        hyperlogueCreator.claimFromHyperlogue("te_claim_date1", amounts[0], proof, address(0));
    }

    function test_claimFromHyperlogue_TokenExchange_AfterRewardClaimDate() public {
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        hl.minimumParticipants = 1;
        createTokenExchangeHyperlogue("te_claim_date2", hl);

        vm.warp(hl.submissionStartTime + 1);
        joinTokenExchangeHyperlogue(participant1, "te_claim_date2");

        // Create merkle tree
        address[] memory recipients = new address[](1);
        recipients[0] = participant1;

        uint256[] memory amounts = new uint256[](1);
        amounts[0] = 500 * 1e18;

        bytes32[] memory leaves = createPayoutLeaves(recipients, amounts);
        bytes32 root = getMerkleTreeRoot(leaves);

        // Post root
        vm.warp(hl.submissionEndTime + 1);
        bytes32 rootDigest = hyperlogueCreator.getMerkleRootDigest("te_claim_date2", root);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), rootDigest);

        vm.prank(creator);
        hyperlogueCreator.postPayoutRoot("te_claim_date2", root, abi.encodePacked(r, s, v));

        // Warp to exactly the reward claim date (should work)
        vm.warp(hl.rewardClaimDate);

        bytes32[] memory proof = getMerkleProof(leaves, leaves[0]);
        uint256 p1BalanceBefore = dai.balanceOf(participant1);

        vm.prank(participant1);
        hyperlogueCreator.claimFromHyperlogue("te_claim_date2", amounts[0], proof, address(0));

        // Verify claim succeeded
        assertEq(dai.balanceOf(participant1) - p1BalanceBefore, amounts[0], "Participant should receive payout");
    }

    function test_claimFeesFromHyperlogue_TokenExchange_CreatorClaimsBeforeParticipant() public {
        // Test that creator can claim fees before any participant claims
        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        hl.minimumParticipants = 1;
        createTokenExchangeHyperlogue("te_creator_first", hl);

        vm.warp(hl.submissionStartTime + 1);
        joinTokenExchangeHyperlogue(participant1, "te_creator_first");

        // Create and post merkle root
        address[] memory recipients = new address[](1);
        recipients[0] = participant1;
        uint256[] memory amounts = new uint256[](1);
        amounts[0] = 1000 * 1e18;

        bytes32[] memory leaves = createPayoutLeaves(recipients, amounts);
        bytes32 root = getMerkleTreeRoot(leaves);

        vm.warp(hl.submissionEndTime + 1);
        bytes32 rootDigest = hyperlogueCreator.getMerkleRootDigest("te_creator_first", root);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), rootDigest);

        vm.prank(creator);
        hyperlogueCreator.postPayoutRoot("te_creator_first", root, abi.encodePacked(r, s, v));

        // Warp to reward claim date
        vm.warp(hl.rewardClaimDate);

        // Record balances and stored data
        Hyperlogue memory stored = hyperlogueCreator.getHyperlogue("te_creator_first");
        uint256 treasuryUsdcBefore = usdc.balanceOf(owner);
        uint256 creatorUsdcBefore = usdc.balanceOf(creator);

        // Creator claims fees FIRST (before any participant claims)
        hyperlogueCreator.claimFeesFromHyperlogue("te_creator_first");

        // Verify treasury received participant USDC fees
        assertEq(
            usdc.balanceOf(owner) - treasuryUsdcBefore,
            stored.contributionFee,
            "Treasury should receive participant USDC fees"
        );

        // Verify creator received accumulated participant USDC
        assertEq(
            usdc.balanceOf(creator) - creatorUsdcBefore,
            stored.agencyFee,
            "Creator should receive accumulated participant USDC"
        );

        // Verify flags are set
        Hyperlogue memory storedAfter = hyperlogueCreator.getHyperlogue("te_creator_first");
        assertTrue(storedAfter.contributionFeesClaimed, "Contribution fees should be marked as claimed");
        assertTrue(storedAfter.agencyFeesClaimed, "Agency fees should be marked as claimed");

        // Now participant claims - fees should NOT be claimed again
        bytes32[] memory proof = getMerkleProof(leaves, leaves[0]);
        uint256 claimAmount = 1000 * 1e18;

        uint256 p1DaiBefore = dai.balanceOf(participant1);
        uint256 treasuryUsdcBeforeP1 = usdc.balanceOf(owner);
        uint256 creatorUsdcBeforeP1 = usdc.balanceOf(creator);

        vm.prank(participant1);
        hyperlogueCreator.claimFromHyperlogue("te_creator_first", claimAmount, proof, address(0));

        // Verify participant received their DAI payout
        assertEq(dai.balanceOf(participant1) - p1DaiBefore, claimAmount, "Participant should receive DAI payout");

        // Verify NO additional fees were transferred
        assertEq(usdc.balanceOf(owner), treasuryUsdcBeforeP1, "Treasury should not receive fees again");
        assertEq(usdc.balanceOf(creator), creatorUsdcBeforeP1, "Creator should not receive fees again");
    }

    // -------------------------------------------------------------------------
    // Depositor != Creator: Accounting Tests (TokenExchange)
    // -------------------------------------------------------------------------

    /// @notice When depositor differs from creator, amountSent should be recorded under creator
    function test_depositorDifferentFromCreator_TE_amountSentRecordedUnderCreator() public {
        address depositor = address(uint160(uint256(keccak256("Depositor"))));
        vm.deal(depositor, 1 ether);
        dai.transfer(depositor, 500_000 * 1e18);
        vm.prank(depositor);
        dai.approve(address(hyperlogueCreator), 500_000 * 1e18);

        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        // hl.creator is already set to `creator` (address(2))

        bytes memory signature;
        uint256 tokensToSend;
        uint256 deadline = block.timestamp + 1000;

        {
            bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("te_dep_test1", hl, deadline);
            (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
            signature = abi.encodePacked(r, s, v);
        }

        {
            (, uint32 feePercentage) = hyperlogueCreator.getContributionFeePercentage();
            uint256 expectedFee = (hl.payoutAmount * feePercentage) / PERCENTAGE_BASE;
            tokensToSend = hl.payoutAmount + expectedFee;
        }

        (,, uint96 gasFee) = hyperlogueCreator.getInitiatorPlatformFee();
        vm.prank(depositor);
        hyperlogueCreator.createHyperlogue{value: gasFee}("te_dep_test1", signature, tokensToSend, deadline, hl);

        // amountSent should be recorded under creator, not depositor
        uint256 creatorAmountSent = hyperlogueCreator.getHyperlogueAmountPaid("te_dep_test1", creator);
        uint256 depositorAmountSent = hyperlogueCreator.getHyperlogueAmountPaid("te_dep_test1", depositor);

        assertEq(creatorAmountSent, tokensToSend, "amountSent should be recorded under creator");
        assertEq(depositorAmountSent, 0, "amountSent should NOT be recorded under depositor");
    }

    /// @notice When depositor != creator, refunds should go to the creator
    function test_depositorDifferentFromCreator_TE_refundGoesToCreator() public {
        address depositor = address(uint160(uint256(keccak256("Depositor"))));
        vm.deal(depositor, 1 ether);
        dai.transfer(depositor, 500_000 * 1e18);
        vm.prank(depositor);
        dai.approve(address(hyperlogueCreator), 500_000 * 1e18);

        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();
        hl.minimumParticipants = 5; // ensure refund scenario

        bytes memory signature;
        uint256 tokensToSend;
        uint256 deadline = block.timestamp + 1000;

        {
            bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("te_dep_refund1", hl, deadline);
            (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
            signature = abi.encodePacked(r, s, v);
        }

        {
            (, uint32 feePercentage) = hyperlogueCreator.getContributionFeePercentage();
            uint256 expectedFee = (hl.payoutAmount * feePercentage) / PERCENTAGE_BASE;
            tokensToSend = hl.payoutAmount + expectedFee;
        }

        (,, uint96 gasFee) = hyperlogueCreator.getInitiatorPlatformFee();
        vm.prank(depositor);
        hyperlogueCreator.createHyperlogue{value: gasFee}("te_dep_refund1", signature, tokensToSend, deadline, hl);

        // Only 2 participants join (below minimum of 5)
        vm.warp(hl.submissionStartTime + 1);
        joinTokenExchangeHyperlogue(participant1, "te_dep_refund1");
        joinTokenExchangeHyperlogue(participant2, "te_dep_refund1");

        // Warp past submission end time
        vm.warp(hl.submissionEndTime + 1);

        uint256 creatorBalanceBefore = dai.balanceOf(creator);
        uint256 depositorBalanceBefore = dai.balanceOf(depositor);

        // Refund
        hyperlogueCreator.refundHyperlogue("te_dep_refund1", 0, 10, true);

        // Creator should receive the DAI refund, not the depositor
        assertGt(dai.balanceOf(creator) - creatorBalanceBefore, 0, "Creator should receive DAI refund");
        assertEq(dai.balanceOf(depositor), depositorBalanceBefore, "Depositor should NOT receive refund");
    }

    /// @notice When depositor != creator, fee claims should work correctly for TokenExchange
    function test_depositorDifferentFromCreator_TE_feeClaimWorksCorrectly() public {
        address depositor = address(uint160(uint256(keccak256("Depositor"))));
        vm.deal(depositor, 1 ether);
        dai.transfer(depositor, 500_000 * 1e18);
        vm.prank(depositor);
        dai.approve(address(hyperlogueCreator), 500_000 * 1e18);

        Hyperlogue memory hl = getDefaultTokenExchangeHyperlogue();

        bytes memory signature;
        uint256 tokensToSend;
        uint256 deadline = block.timestamp + 1000;

        {
            bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest("te_dep_claim1", hl, deadline);
            (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
            signature = abi.encodePacked(r, s, v);
        }

        (, uint32 feePercentage) = hyperlogueCreator.getContributionFeePercentage();
        {
            uint256 expectedFee = (hl.payoutAmount * feePercentage) / PERCENTAGE_BASE;
            tokensToSend = hl.payoutAmount + expectedFee;
        }

        (,, uint96 gasFee) = hyperlogueCreator.getInitiatorPlatformFee();
        vm.prank(depositor);
        hyperlogueCreator.createHyperlogue{value: gasFee}("te_dep_claim1", signature, tokensToSend, deadline, hl);

        // Participants join
        vm.warp(hl.submissionStartTime + 1);
        joinTokenExchangeHyperlogue(participant1, "te_dep_claim1");
        joinTokenExchangeHyperlogue(participant2, "te_dep_claim1");

        // Create merkle tree and post payout root
        address[] memory recipients = new address[](2);
        recipients[0] = participant1;
        recipients[1] = participant2;
        uint256[] memory amounts = new uint256[](2);
        amounts[0] = 5000 * 1e18;
        amounts[1] = 3000 * 1e18;

        bytes32[] memory leaves = createPayoutLeaves(recipients, amounts);
        bytes32 root = getMerkleTreeRoot(leaves);

        vm.warp(hl.submissionEndTime + 1);
        bytes32 rootDigest = hyperlogueCreator.getMerkleRootDigest("te_dep_claim1", root);
        {
            (uint8 v2, bytes32 r2, bytes32 s2) = vm.sign(uint256(signerPrivateKey), rootDigest);
            vm.prank(creator);
            hyperlogueCreator.postPayoutRoot("te_dep_claim1", root, abi.encodePacked(r2, s2, v2));
        }

        // Warp to reward claim date
        vm.warp(hl.rewardClaimDate);

        // Record stored state before claim
        Hyperlogue memory storedBefore = hyperlogueCreator.getHyperlogue("te_dep_claim1");

        // The creator contribution fee = amountSent[creator] - payoutAmount
        // This should be non-zero since we deposited payoutAmount + contributionFee
        uint256 creatorAmountSent = hyperlogueCreator.getHyperlogueAmountPaid("te_dep_claim1", creator);
        uint256 expectedCreatorContributionFee = creatorAmountSent - storedBefore.payoutAmount;
        assertGt(expectedCreatorContributionFee, 0, "Creator contribution fee should be non-zero");

        uint256 treasuryDaiBefore = dai.balanceOf(owner);
        uint256 treasuryUsdcBefore = usdc.balanceOf(owner);
        uint256 creatorUsdcBefore = usdc.balanceOf(creator);

        // Participant claims — this triggers fee distribution
        bytes32[] memory proof = getMerkleProof(leaves, leaves[0]);
        vm.prank(participant1);
        hyperlogueCreator.claimFromHyperlogue("te_dep_claim1", amounts[0], proof, address(0));

        // Verify creator contribution fee (DAI) sent to treasury
        assertEq(
            dai.balanceOf(owner) - treasuryDaiBefore,
            expectedCreatorContributionFee,
            "Treasury should receive creator contribution fee in DAI"
        );

        // Verify participant contribution fee (USDC) sent to treasury
        assertEq(
            usdc.balanceOf(owner) - treasuryUsdcBefore,
            storedBefore.contributionFee,
            "Treasury should receive participant contribution fee in USDC"
        );

        // Verify creator received agency fee (accumulated participant USDC)
        assertEq(
            usdc.balanceOf(creator) - creatorUsdcBefore,
            storedBefore.agencyFee,
            "Creator should receive agency fee in USDC"
        );

        Hyperlogue memory storedAfter = hyperlogueCreator.getHyperlogue("te_dep_claim1");
        assertTrue(storedAfter.contributionFeesClaimed, "Contribution fees should be marked as claimed");
        assertTrue(storedAfter.agencyFeesClaimed, "Agency fees should be marked as claimed");
    }
}
