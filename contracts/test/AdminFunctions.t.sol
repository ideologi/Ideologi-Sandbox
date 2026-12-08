// SPDX-License-Identifier: AGPL-3.0-only
pragma solidity 0.8.26;

import "forge-std/Test.sol";
import "../src/HyperlogueCreator.sol";
import {TestToken} from "../src/TestToken.sol";
import {ERC1967Proxy} from "@openzeppelin/contracts/proxy/ERC1967/ERC1967Proxy.sol";
import {IAccessControl} from "@openzeppelin/contracts/access/IAccessControl.sol";

/**
 * @title AdminFunctionsTest
 * @notice Comprehensive test suite for admin, maintainer, and moderator functions
 * @dev Tests role-based access control, treasury management, and parameter settings
 */
contract AdminFunctionsTest is Test {
    // -------------------------------------------------------------------------
    // Constants
    // -------------------------------------------------------------------------
    uint256 constant PERCENTAGE_BASE = 10_000;

    // Role constants (matching HyperlogueCreator.sol)
    bytes32 constant DEFAULT_ADMIN_ROLE = 0x00;
    bytes32 constant MAINTAINER_ROLE = 0x339759585899103d2ace64958e37e18ccb0504652c81d4a1b8aa80fe2126ab95;
    bytes32 constant MODERATOR_ROLE = 0x71f3d55856e4058ed06ee057d79ada615f65cdf5f9ee88181b914225088f834f;

    // -------------------------------------------------------------------------
    // Contracts
    // -------------------------------------------------------------------------
    HyperlogueCreator public hyperlogueCreator;
    TestToken public usdc;

    // -------------------------------------------------------------------------
    // Test Addresses
    // -------------------------------------------------------------------------
    address public owner = address(1);
    address public admin = address(2);
    address public maintainer = address(3);
    address public moderator = address(4);
    address public upgrader = address(5);
    address public unauthorizedUser = address(6);
    address public newTreasury = address(7);
    address public newSigner = address(8);
    address public newRelayer = address(9);

    // -------------------------------------------------------------------------
    // Signer keys
    // -------------------------------------------------------------------------
    address public signer = address(0x0d29F1B4A99D865f91FaeC4eaa46503970F21951);
    bytes32 public signerPrivateKey = 0x4c0883a69102937d6231471b5dbb6204fe512961708279bad8e7a866d14db74e;

    // -------------------------------------------------------------------------
    // Setup
    // -------------------------------------------------------------------------
    function setUp() public {
        // Deploy implementation
        HyperlogueCreator implementation = new HyperlogueCreator();

        // Give ETH to test addresses
        vm.deal(owner, 10 ether);
        vm.deal(admin, 10 ether);
        vm.deal(maintainer, 10 ether);
        vm.deal(moderator, 10 ether);
        vm.deal(upgrader, 10 ether);
        vm.deal(unauthorizedUser, 10 ether);

        // Deploy proxy with initialization
        ERC1967Proxy proxy = new ERC1967Proxy(
            address(implementation),
            abi.encodeCall(
                HyperlogueCreator.initialize,
                (
                    InitializeConfig({
                        owner: owner,
                        signer: signer,
                        upgrader: upgrader,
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

        // Grant roles
        vm.startPrank(owner);
        hyperlogueCreator.grantRole(DEFAULT_ADMIN_ROLE, admin);
        hyperlogueCreator.grantRole(MAINTAINER_ROLE, maintainer);
        hyperlogueCreator.grantRole(MODERATOR_ROLE, moderator);
        vm.stopPrank();

        // Deploy test token
        usdc = new TestToken("USDC", "USDC", 1_000_000 * 1e6);
    }

    // =========================================================================
    // ADMIN ROLE TESTS - DEFAULT_ADMIN_ROLE
    // =========================================================================

    // -------------------------------------------------------------------------
    // setSigner Tests
    // -------------------------------------------------------------------------

    function test_SetSigner_Success_AsAdmin() public {
        vm.prank(admin);
        hyperlogueCreator.setSigner(newSigner);

        assertEq(hyperlogueCreator.getSigner(), newSigner);
    }

    function test_SetSigner_Success_AsOwner() public {
        vm.prank(owner);
        hyperlogueCreator.setSigner(newSigner);

        assertEq(hyperlogueCreator.getSigner(), newSigner);
    }

    function test_SetSigner_Revert_AsMaintainer() public {
        vm.prank(maintainer);
        vm.expectRevert();
        hyperlogueCreator.setSigner(newSigner);
    }

    function test_SetSigner_Revert_AsModerator() public {
        vm.prank(moderator);
        vm.expectRevert();
        hyperlogueCreator.setSigner(newSigner);
    }

    function test_SetSigner_Revert_AsUnauthorized() public {
        vm.prank(unauthorizedUser);
        vm.expectRevert();
        hyperlogueCreator.setSigner(newSigner);
    }

    function test_SetSigner_EmitsEvent() public {
        vm.prank(admin);
        vm.expectEmit(true, true, true, true);
        emit SignerChanged(newSigner);
        hyperlogueCreator.setSigner(newSigner);
    }

    // -------------------------------------------------------------------------
    // setResultPostRelayer Tests
    // -------------------------------------------------------------------------

    function test_SetResultPostRelayer_Success_AsAdmin() public {
        vm.prank(admin);
        hyperlogueCreator.setResultPostRelayer(newRelayer);

        assertEq(hyperlogueCreator.getResultPostRelayer(), newRelayer);
    }

    function test_SetResultPostRelayer_Revert_AsMaintainer() public {
        vm.prank(maintainer);
        vm.expectRevert();
        hyperlogueCreator.setResultPostRelayer(newRelayer);
    }

    function test_SetResultPostRelayer_Revert_AsUnauthorized() public {
        vm.prank(unauthorizedUser);
        vm.expectRevert();
        hyperlogueCreator.setResultPostRelayer(newRelayer);
    }

    function test_SetResultPostRelayer_EmitsEvent() public {
        vm.prank(admin);
        vm.expectEmit(true, true, true, true);
        emit ResultPostRelayerChanged(newRelayer);
        hyperlogueCreator.setResultPostRelayer(newRelayer);
    }

    // -------------------------------------------------------------------------
    // setTreasury Tests
    // -------------------------------------------------------------------------

    function test_SetTreasury_Success_AsAdmin() public {
        vm.prank(admin);
        hyperlogueCreator.setTreasury(newTreasury);

        assertEq(hyperlogueCreator.getTreasury(), newTreasury);
    }

    function test_SetTreasury_Revert_AsMaintainer() public {
        vm.prank(maintainer);
        vm.expectRevert();
        hyperlogueCreator.setTreasury(newTreasury);
    }

    function test_SetTreasury_Revert_AsUnauthorized() public {
        vm.prank(unauthorizedUser);
        vm.expectRevert();
        hyperlogueCreator.setTreasury(newTreasury);
    }

    function test_SetTreasury_EmitsEvent() public {
        vm.prank(admin);
        vm.expectEmit(true, true, true, true);
        emit TreasuryChanged(newTreasury);
        hyperlogueCreator.setTreasury(newTreasury);
    }

    // TODO: Add when zero-address check is implemented
    // function test_SetTreasury_Revert_ZeroAddress() public {
    //     vm.prank(admin);
    //     vm.expectRevert(TreasuryCannotBeZero.selector);
    //     hyperlogueCreator.setTreasury(address(0));
    // }

    // -------------------------------------------------------------------------
    // claimEth Tests
    // -------------------------------------------------------------------------

    function test_ClaimEth_Success_AsMaintainer() public {
        // Send ETH to contract
        vm.deal(address(hyperlogueCreator), 5 ether);

        // Set treasury
        vm.prank(admin);
        hyperlogueCreator.setTreasury(newTreasury);

        uint256 treasuryBalanceBefore = newTreasury.balance;
        uint256 contractBalance = address(hyperlogueCreator).balance;

        vm.prank(maintainer);
        hyperlogueCreator.claimEth();

        assertEq(newTreasury.balance, treasuryBalanceBefore + contractBalance);
        assertEq(address(hyperlogueCreator).balance, 0);
    }

    function test_ClaimEth_Revert_AsUnauthorized() public {
        vm.deal(address(hyperlogueCreator), 5 ether);

        vm.prank(unauthorizedUser);
        vm.expectRevert();
        hyperlogueCreator.claimEth();
    }

    // -------------------------------------------------------------------------
    // setAgencyFeePercentageThreshold Tests
    // -------------------------------------------------------------------------

    function test_SetAgencyFeeThreshold_Success_AsAdmin() public {
        uint256 newThreshold = 2000; // 20%

        vm.prank(admin);
        hyperlogueCreator.setAgencyFeePercentageThresholdForFundedHyperlogues(newThreshold);

        assertEq(hyperlogueCreator.getAgencyFeePercentageThresholdForFundedHyperlogues(), newThreshold);
    }

    function test_SetAgencyFeeThreshold_Revert_AsMaintainer() public {
        vm.prank(maintainer);
        vm.expectRevert();
        hyperlogueCreator.setAgencyFeePercentageThresholdForFundedHyperlogues(2000);
    }

    function test_SetAgencyFeeThreshold_EmitsEvent() public {
        vm.prank(admin);
        vm.expectEmit(true, true, true, true);
        emit AgencyFeePercentageThresholdChanged(2000);
        hyperlogueCreator.setAgencyFeePercentageThresholdForFundedHyperlogues(2000);
    }

    // -------------------------------------------------------------------------
    // setMaxContributionFeePercentage Tests
    // -------------------------------------------------------------------------

    function test_SetMaxTransactionFee_Success_AsAdmin() public {
        uint256 newFundedMax = 1500; // 15%
        uint256 newTokenExchangeMax = 1800; // 18%

        // Test Funded type
        vm.prank(admin);
        hyperlogueCreator.setMaxContributionFeePercentage(HyperlogueType.Funded, newFundedMax);
        (uint256 fundedMax, uint256 tokenExchangeMax) = hyperlogueCreator.getMaxContributionFeePercentage();
        assertEq(fundedMax, newFundedMax);

        // Test TokenExchange type
        vm.prank(admin);
        hyperlogueCreator.setMaxContributionFeePercentage(HyperlogueType.TokenExchange, newTokenExchangeMax);
        (fundedMax, tokenExchangeMax) = hyperlogueCreator.getMaxContributionFeePercentage();
        assertEq(tokenExchangeMax, newTokenExchangeMax);
    }

    function test_SetMaxTransactionFee_Revert_AsMaintainer() public {
        vm.prank(maintainer);
        vm.expectRevert();
        hyperlogueCreator.setMaxContributionFeePercentage(HyperlogueType.Funded, 1500);
    }

    function test_SetMaxTransactionFee_EmitsEvent() public {
        vm.prank(admin);
        vm.expectEmit(true, true, true, true);
        emit MaxContributionFeePercentageChanged(HyperlogueType.Funded, 1500);
        hyperlogueCreator.setMaxContributionFeePercentage(HyperlogueType.Funded, 1500);
    }

    // =========================================================================
    // MAINTAINER ROLE TESTS - MAINTAINER_ROLE
    // =========================================================================

    // -------------------------------------------------------------------------
    // setContributionFeePercentage Tests
    // -------------------------------------------------------------------------

    function test_SetContributionFee_Success_AsMaintainer() public {
        uint256 newFee = 200; // 2%

        // Test Funded type
        vm.prank(maintainer);
        hyperlogueCreator.setContributionFeePercentage(HyperlogueType.Funded, uint32(newFee));
        (uint32 fundedFee, uint32 tokenExchangeFee) = hyperlogueCreator.getContributionFeePercentage();
        assertEq(fundedFee, newFee);

        // Test TokenExchange type
        uint256 newFee2 = 300; // 3%
        vm.prank(maintainer);
        hyperlogueCreator.setContributionFeePercentage(HyperlogueType.TokenExchange, uint32(newFee2));
        (fundedFee, tokenExchangeFee) = hyperlogueCreator.getContributionFeePercentage();
        assertEq(tokenExchangeFee, newFee2);
    }

    function test_SetContributionFee_Revert_ExceedsMax() public {
        (uint256 maxFee,) = hyperlogueCreator.getMaxContributionFeePercentage();

        vm.prank(maintainer);
        vm.expectRevert(ContributionFeePercentageOutOfRange.selector);
        hyperlogueCreator.setContributionFeePercentage(HyperlogueType.Funded, uint32(maxFee + 1));
    }

    function test_SetContributionFee_Revert_AsUnauthorized() public {
        vm.prank(unauthorizedUser);
        vm.expectRevert();
        hyperlogueCreator.setContributionFeePercentage(HyperlogueType.Funded, 200);
    }

    function test_SetContributionFee_EmitsEvent() public {
        vm.prank(maintainer);
        vm.expectEmit(true, true, true, true);
        emit ContributionFeePercentageChanged(HyperlogueType.Funded, 200);
        hyperlogueCreator.setContributionFeePercentage(HyperlogueType.Funded, 200);
    }

    // -------------------------------------------------------------------------
    // setInitiatorPlatformFee Tests
    // -------------------------------------------------------------------------

    function test_SetInitiatorFee_Success_AsMaintainer() public {
        uint96 newFundedFee = 0.001 ether;
        uint96 newUnfundedFee = 0.002 ether;
        uint96 newTokenExchangeFee = 0.003 ether;

        // Test Funded type
        vm.prank(maintainer);
        hyperlogueCreator.setInitiatorPlatformFee(HyperlogueType.Funded, newFundedFee);
        (uint96 fundedFee, uint96 unfundedFee, uint96 tokenExchangeFee) = hyperlogueCreator.getInitiatorPlatformFee();
        assertEq(fundedFee, newFundedFee);

        // Test Unfunded type
        vm.prank(maintainer);
        hyperlogueCreator.setInitiatorPlatformFee(HyperlogueType.Unfunded, newUnfundedFee);
        (fundedFee, unfundedFee, tokenExchangeFee) = hyperlogueCreator.getInitiatorPlatformFee();
        assertEq(unfundedFee, newUnfundedFee);

        // Test TokenExchange type
        vm.prank(maintainer);
        hyperlogueCreator.setInitiatorPlatformFee(HyperlogueType.TokenExchange, newTokenExchangeFee);
        (fundedFee, unfundedFee, tokenExchangeFee) = hyperlogueCreator.getInitiatorPlatformFee();
        assertEq(tokenExchangeFee, newTokenExchangeFee);
    }

    function test_SetInitiatorFee_Revert_AsUnauthorized() public {
        vm.prank(unauthorizedUser);
        vm.expectRevert();
        hyperlogueCreator.setInitiatorPlatformFee(HyperlogueType.Funded, 0.001 ether);
    }

    function test_SetInitiatorFee_EmitsEvent() public {
        vm.prank(maintainer);
        vm.expectEmit(true, true, true, true);
        emit InitiatorPlatformFeeChanged(HyperlogueType.Funded, 0.001 ether);
        hyperlogueCreator.setInitiatorPlatformFee(HyperlogueType.Funded, 0.001 ether);
    }

    // -------------------------------------------------------------------------
    // setParticipantPlatformFee Tests
    // -------------------------------------------------------------------------

    function test_SetParticipantFee_Success_AsMaintainer() public {
        uint96 newFundedFee = 0.0005 ether;
        uint96 newTokenExchangeFee = 0.0006 ether;

        // Test Funded type
        vm.prank(maintainer);
        hyperlogueCreator.setParticipantPlatformFee(HyperlogueType.Funded, newFundedFee);
        (uint96 fundedFee, uint96 tokenExchangeFee) = hyperlogueCreator.getParticipantPlatformFee();
        assertEq(fundedFee, newFundedFee);

        // Test TokenExchange type
        vm.prank(maintainer);
        hyperlogueCreator.setParticipantPlatformFee(HyperlogueType.TokenExchange, newTokenExchangeFee);
        (fundedFee, tokenExchangeFee) = hyperlogueCreator.getParticipantPlatformFee();
        assertEq(tokenExchangeFee, newTokenExchangeFee);
    }

    function test_SetParticipantFee_Revert_AsUnauthorized() public {
        vm.prank(unauthorizedUser);
        vm.expectRevert();
        hyperlogueCreator.setParticipantPlatformFee(HyperlogueType.Funded, 0.0005 ether);
    }

    function test_SetParticipantFee_EmitsEvent() public {
        vm.prank(maintainer);
        vm.expectEmit(true, true, true, true);
        emit ParticipantPlatformFeeChanged(HyperlogueType.Funded, 0.0005 ether);
        hyperlogueCreator.setParticipantPlatformFee(HyperlogueType.Funded, 0.0005 ether);
    }

    // -------------------------------------------------------------------------
    // setFreeParticipantsForUnfundedHyperlogues Tests
    // -------------------------------------------------------------------------

    function test_SetFreeParticipants_Success_AsMaintainer() public {
        uint32 newFreeSlots = 20;

        vm.prank(maintainer);
        hyperlogueCreator.setFreeParticipantsForUnfundedHyperlogues(newFreeSlots);

        assertEq(hyperlogueCreator.getFreeParticipantsForUnfundedHyperlogues(), newFreeSlots);
    }

    function test_SetFreeParticipants_Revert_AsUnauthorized() public {
        vm.prank(unauthorizedUser);
        vm.expectRevert();
        hyperlogueCreator.setFreeParticipantsForUnfundedHyperlogues(20);
    }

    function test_SetFreeParticipants_EmitsEvent() public {
        vm.prank(maintainer);
        vm.expectEmit(true, true, true, true);
        emit FreeParticipantsForUnfundedHyperloguesChanged(20);
        hyperlogueCreator.setFreeParticipantsForUnfundedHyperlogues(20);
    }

    // -------------------------------------------------------------------------
    // setPerParticipantFeeForUnfundedHyperlogues Tests
    // -------------------------------------------------------------------------

    function test_SetPerParticipantFee_Success_AsMaintainer() public {
        uint96 newFee = 0.0002 ether;

        vm.prank(maintainer);
        hyperlogueCreator.setPerParticipantFeeForUnfundedHyperlogues(newFee);

        assertEq(hyperlogueCreator.getPerParticipantFeeForUnfundedHyperlogues(), newFee);
    }

    function test_SetPerParticipantFee_Revert_AsUnauthorized() public {
        vm.prank(unauthorizedUser);
        vm.expectRevert();
        hyperlogueCreator.setPerParticipantFeeForUnfundedHyperlogues(0.0002 ether);
    }

    function test_SetPerParticipantFee_EmitsEvent() public {
        vm.prank(maintainer);
        vm.expectEmit(true, true, true, true);
        emit PerParticipantFeeForUnfundedHyperloguesChanged(0.0002 ether);
        hyperlogueCreator.setPerParticipantFeeForUnfundedHyperlogues(0.0002 ether);
    }

    // -------------------------------------------------------------------------
    // setMinOffsetForSubmissionStart Tests
    // -------------------------------------------------------------------------

    function test_SetMinOffset_Success_AsMaintainer() public {
        uint32 newFundedOffset = 200;
        uint32 newUnfundedOffset = 300;
        uint32 newTokenExchangeOffset = 400;

        // Test Funded type
        vm.prank(maintainer);
        hyperlogueCreator.setMinOffsetForSubmissionStart(HyperlogueType.Funded, newFundedOffset);
        (uint32 fundedOffset, uint32 unfundedOffset, uint32 tokenExchangeOffset) =
            hyperlogueCreator.getMinOffsetForSubmissionStart();
        assertEq(fundedOffset, newFundedOffset);

        // Test Unfunded type
        vm.prank(maintainer);
        hyperlogueCreator.setMinOffsetForSubmissionStart(HyperlogueType.Unfunded, newUnfundedOffset);
        (fundedOffset, unfundedOffset, tokenExchangeOffset) = hyperlogueCreator.getMinOffsetForSubmissionStart();
        assertEq(unfundedOffset, newUnfundedOffset);

        // Test TokenExchange type
        vm.prank(maintainer);
        hyperlogueCreator.setMinOffsetForSubmissionStart(HyperlogueType.TokenExchange, newTokenExchangeOffset);
        (fundedOffset, unfundedOffset, tokenExchangeOffset) = hyperlogueCreator.getMinOffsetForSubmissionStart();
        assertEq(tokenExchangeOffset, newTokenExchangeOffset);
    }

    function test_SetMinOffset_Revert_AsUnauthorized() public {
        vm.prank(unauthorizedUser);
        vm.expectRevert();
        hyperlogueCreator.setMinOffsetForSubmissionStart(HyperlogueType.Funded, 200);
    }

    function test_SetMinOffset_EmitsEvent() public {
        vm.prank(maintainer);
        vm.expectEmit(true, true, true, true);
        emit MinOffsetStartChange(HyperlogueType.Funded, 200);
        hyperlogueCreator.setMinOffsetForSubmissionStart(HyperlogueType.Funded, 200);
    }

    // -------------------------------------------------------------------------
    // setDefaultPostResultsGraceOffset Tests
    // -------------------------------------------------------------------------

    function test_SetDefaultGraceOffset_Success_AsMaintainer() public {
        uint48 newFundedOffset = 2 days;
        uint48 newUnfundedOffset = 3 days;
        uint48 newTokenExchangeOffset = 4 days;

        // Test Funded type
        vm.prank(maintainer);
        hyperlogueCreator.setDefaultPostResultsGraceOffset(HyperlogueType.Funded, newFundedOffset);
        (uint48 fundedOffset, uint48 unfundedOffset, uint48 tokenExchangeOffset) =
            hyperlogueCreator.getDefaultPostResultsGraceOffset();
        assertEq(fundedOffset, newFundedOffset);

        // Test Unfunded type
        vm.prank(maintainer);
        hyperlogueCreator.setDefaultPostResultsGraceOffset(HyperlogueType.Unfunded, newUnfundedOffset);
        (fundedOffset, unfundedOffset, tokenExchangeOffset) = hyperlogueCreator.getDefaultPostResultsGraceOffset();
        assertEq(unfundedOffset, newUnfundedOffset);

        // Test TokenExchange type
        vm.prank(maintainer);
        hyperlogueCreator.setDefaultPostResultsGraceOffset(HyperlogueType.TokenExchange, newTokenExchangeOffset);
        (fundedOffset, unfundedOffset, tokenExchangeOffset) = hyperlogueCreator.getDefaultPostResultsGraceOffset();
        assertEq(tokenExchangeOffset, newTokenExchangeOffset);
    }

    function test_SetDefaultGraceOffset_Revert_AsUnauthorized() public {
        vm.prank(unauthorizedUser);
        vm.expectRevert();
        hyperlogueCreator.setDefaultPostResultsGraceOffset(HyperlogueType.Funded, 2 days);
    }

    function test_SetDefaultGraceOffset_EmitsEvent() public {
        vm.prank(maintainer);
        vm.expectEmit(true, true, true, true);
        emit DefaultPostResultsGraceOffsetChanged(HyperlogueType.Funded, 2 days);
        hyperlogueCreator.setDefaultPostResultsGraceOffset(HyperlogueType.Funded, 2 days);
    }

    // -------------------------------------------------------------------------
    // setMaxPostResultsGraceOffset Tests
    // -------------------------------------------------------------------------

    function test_SetMaxGraceOffset_Success_AsMaintainer() public {
        uint48 newFundedOffset = 2 weeks;
        uint48 newUnfundedOffset = 3 weeks;
        uint48 newTokenExchangeOffset = 4 weeks;

        // Test Funded type
        vm.prank(maintainer);
        hyperlogueCreator.setMaxPostResultsGraceOffset(HyperlogueType.Funded, newFundedOffset);
        (uint48 fundedOffset, uint48 unfundedOffset, uint48 tokenExchangeOffset) =
            hyperlogueCreator.getMaxPostResultsGraceOffset();
        assertEq(fundedOffset, newFundedOffset);

        // Test Unfunded type
        vm.prank(maintainer);
        hyperlogueCreator.setMaxPostResultsGraceOffset(HyperlogueType.Unfunded, newUnfundedOffset);
        (fundedOffset, unfundedOffset, tokenExchangeOffset) = hyperlogueCreator.getMaxPostResultsGraceOffset();
        assertEq(unfundedOffset, newUnfundedOffset);

        // Test TokenExchange type
        vm.prank(maintainer);
        hyperlogueCreator.setMaxPostResultsGraceOffset(HyperlogueType.TokenExchange, newTokenExchangeOffset);
        (fundedOffset, unfundedOffset, tokenExchangeOffset) = hyperlogueCreator.getMaxPostResultsGraceOffset();
        assertEq(tokenExchangeOffset, newTokenExchangeOffset);
    }

    function test_SetMaxGraceOffset_Revert_AsUnauthorized() public {
        vm.prank(unauthorizedUser);
        vm.expectRevert();
        hyperlogueCreator.setMaxPostResultsGraceOffset(HyperlogueType.Funded, 2 weeks);
    }

    function test_SetMaxGraceOffset_EmitsEvent() public {
        vm.prank(maintainer);
        vm.expectEmit(true, true, true, true);
        emit MaxPostResultsGraceOffsetChanged(HyperlogueType.Funded, 2 weeks);
        hyperlogueCreator.setMaxPostResultsGraceOffset(HyperlogueType.Funded, 2 weeks);
    }

    // -------------------------------------------------------------------------
    // setMinimumMaxParticipants Tests
    // -------------------------------------------------------------------------

    function test_SetMinimumMaxParticipants_Success_AsMaintainer() public {
        uint32 newFundedMin = 20;
        uint32 newUnfundedMin = 25;
        uint32 newTokenExchangeMin = 30;

        // Test Funded type
        vm.prank(maintainer);
        hyperlogueCreator.setMinimumMaxParticipants(HyperlogueType.Funded, newFundedMin);
        (uint32 fundedMin, uint32 unfundedMin, uint32 tokenExchangeMin) = hyperlogueCreator.getMinimumMaxParticipants();
        assertEq(fundedMin, newFundedMin);

        // Test Unfunded type
        vm.prank(maintainer);
        hyperlogueCreator.setMinimumMaxParticipants(HyperlogueType.Unfunded, newUnfundedMin);
        (fundedMin, unfundedMin, tokenExchangeMin) = hyperlogueCreator.getMinimumMaxParticipants();
        assertEq(unfundedMin, newUnfundedMin);

        // Test TokenExchange type
        vm.prank(maintainer);
        hyperlogueCreator.setMinimumMaxParticipants(HyperlogueType.TokenExchange, newTokenExchangeMin);
        (fundedMin, unfundedMin, tokenExchangeMin) = hyperlogueCreator.getMinimumMaxParticipants();
        assertEq(tokenExchangeMin, newTokenExchangeMin);
    }

    function test_SetMinimumMaxParticipants_Revert_AsUnauthorized() public {
        vm.prank(unauthorizedUser);
        vm.expectRevert();
        hyperlogueCreator.setMinimumMaxParticipants(HyperlogueType.Funded, 20);
    }

    function test_SetMinimumMaxParticipants_EmitsEvent() public {
        vm.prank(maintainer);
        vm.expectEmit(true, true, true, true);
        emit MinimumMaxParticipantsChanged(HyperlogueType.Funded, 20);
        hyperlogueCreator.setMinimumMaxParticipants(HyperlogueType.Funded, 20);
    }

    // =========================================================================
    // MODERATOR ROLE TESTS - MODERATOR_ROLE
    // =========================================================================

    // Note: rejectHyperlogue tests require creating actual hyperlogues
    // These are covered in the main test files (FundedHyperlogues.t.sol, etc.)
    // Here we just test the role access control

    function test_RejectHyperlogue_HasModeratorRole() public {
        // Verify moderator has the role
        assertTrue(hyperlogueCreator.hasRole(MODERATOR_ROLE, moderator));
    }

    function test_RejectHyperlogue_MaintainerDoesNotHaveModeratorRole() public {
        // Verify maintainer does NOT have moderator role
        assertFalse(hyperlogueCreator.hasRole(MODERATOR_ROLE, maintainer));
    }

    // =========================================================================
    // ROLE MANAGEMENT TESTS
    // =========================================================================

    function test_GrantRole_Success_AsAdmin() public {
        address newMaintainer = address(100);

        vm.prank(admin);
        hyperlogueCreator.grantRole(MAINTAINER_ROLE, newMaintainer);

        assertTrue(hyperlogueCreator.hasRole(MAINTAINER_ROLE, newMaintainer));
    }

    function test_GrantRole_Revert_AsUnauthorized() public {
        address newMaintainer = address(100);

        vm.prank(unauthorizedUser);
        vm.expectRevert();
        hyperlogueCreator.grantRole(MAINTAINER_ROLE, newMaintainer);
    }

    function test_RevokeRole_Success_AsAdmin() public {
        vm.prank(admin);
        hyperlogueCreator.revokeRole(MAINTAINER_ROLE, maintainer);

        assertFalse(hyperlogueCreator.hasRole(MAINTAINER_ROLE, maintainer));
    }

    function test_RevokeRole_Revert_AsUnauthorized() public {
        vm.prank(unauthorizedUser);
        vm.expectRevert();
        hyperlogueCreator.revokeRole(MAINTAINER_ROLE, maintainer);
    }

    function test_RenounceRole_Success() public {
        vm.prank(maintainer);
        hyperlogueCreator.renounceRole(MAINTAINER_ROLE, maintainer);

        assertFalse(hyperlogueCreator.hasRole(MAINTAINER_ROLE, maintainer));
    }

    // =========================================================================
    // UPGRADE AUTHORIZATION TESTS
    // =========================================================================

    function test_Upgrade_Success_AsUpgrader() public {
        HyperlogueCreator newImplementation = new HyperlogueCreator();

        vm.prank(upgrader);
        hyperlogueCreator.upgradeToAndCall(address(newImplementation), "");
    }

    function test_Upgrade_Revert_AsAdmin() public {
        HyperlogueCreator newImplementation = new HyperlogueCreator();

        vm.prank(admin);
        vm.expectRevert();
        hyperlogueCreator.upgradeToAndCall(address(newImplementation), "");
    }

    function test_Upgrade_Revert_AsMaintainer() public {
        HyperlogueCreator newImplementation = new HyperlogueCreator();

        vm.prank(maintainer);
        vm.expectRevert();
        hyperlogueCreator.upgradeToAndCall(address(newImplementation), "");
    }

    function test_Upgrade_Revert_AsUnauthorized() public {
        HyperlogueCreator newImplementation = new HyperlogueCreator();

        vm.prank(unauthorizedUser);
        vm.expectRevert();
        hyperlogueCreator.upgradeToAndCall(address(newImplementation), "");
    }

    // =========================================================================
    // INTEGRATION TESTS
    // =========================================================================

    function test_Integration_AdminCanSetAllParameters() public {
        vm.startPrank(admin);

        // Admin functions
        hyperlogueCreator.setSigner(newSigner);
        hyperlogueCreator.setResultPostRelayer(newRelayer);
        hyperlogueCreator.setTreasury(newTreasury);
        hyperlogueCreator.setAgencyFeePercentageThresholdForFundedHyperlogues(2000);
        hyperlogueCreator.setMaxContributionFeePercentage(HyperlogueType.Funded, 1500);

        vm.stopPrank();

        // Verify all changes
        assertEq(hyperlogueCreator.getSigner(), newSigner);
        assertEq(hyperlogueCreator.getResultPostRelayer(), newRelayer);
        assertEq(hyperlogueCreator.getTreasury(), newTreasury);
        assertEq(hyperlogueCreator.getAgencyFeePercentageThresholdForFundedHyperlogues(), 2000);
        (uint256 fundedMax,) = hyperlogueCreator.getMaxContributionFeePercentage();
        assertEq(fundedMax, 1500);
    }

    function test_Integration_MaintainerCanSetOperationalParameters() public {
        vm.startPrank(maintainer);

        // Maintainer functions
        hyperlogueCreator.setContributionFeePercentage(HyperlogueType.Funded, 200);
        hyperlogueCreator.setInitiatorPlatformFee(HyperlogueType.Funded, 0.001 ether);
        hyperlogueCreator.setParticipantPlatformFee(HyperlogueType.Funded, 0.0005 ether);
        hyperlogueCreator.setFreeParticipantsForUnfundedHyperlogues(20);
        hyperlogueCreator.setPerParticipantFeeForUnfundedHyperlogues(0.0002 ether);
        hyperlogueCreator.setMinOffsetForSubmissionStart(HyperlogueType.Funded, 200);
        hyperlogueCreator.setDefaultPostResultsGraceOffset(HyperlogueType.Funded, 2 days);
        hyperlogueCreator.setMaxPostResultsGraceOffset(HyperlogueType.Funded, 2 weeks);
        hyperlogueCreator.setMinimumMaxParticipants(HyperlogueType.Funded, 20);

        vm.stopPrank();

        // Verify all changes
        (uint32 fundedFee,) = hyperlogueCreator.getContributionFeePercentage();
        assertEq(fundedFee, 200);
        (uint96 fundedInitFee,,) = hyperlogueCreator.getInitiatorPlatformFee();
        assertEq(fundedInitFee, 0.001 ether);
        (uint96 fundedPartFee,) = hyperlogueCreator.getParticipantPlatformFee();
        assertEq(fundedPartFee, 0.0005 ether);
        assertEq(hyperlogueCreator.getFreeParticipantsForUnfundedHyperlogues(), 20);
        assertEq(hyperlogueCreator.getPerParticipantFeeForUnfundedHyperlogues(), 0.0002 ether);
        (uint32 fundedOffset,,) = hyperlogueCreator.getMinOffsetForSubmissionStart();
        assertEq(fundedOffset, 200);
        (uint48 fundedDefGrace,,) = hyperlogueCreator.getDefaultPostResultsGraceOffset();
        assertEq(fundedDefGrace, 2 days);
        (uint48 fundedMaxGrace,,) = hyperlogueCreator.getMaxPostResultsGraceOffset();
        assertEq(fundedMaxGrace, 2 weeks);
        (uint32 fundedMin,,) = hyperlogueCreator.getMinimumMaxParticipants();
        assertEq(fundedMin, 20);
    }

    function test_Integration_MaintainerCannotSetAdminParameters() public {
        vm.startPrank(maintainer);

        vm.expectRevert();
        hyperlogueCreator.setSigner(newSigner);

        vm.expectRevert();
        hyperlogueCreator.setResultPostRelayer(newRelayer);

        vm.expectRevert();
        hyperlogueCreator.setTreasury(newTreasury);

        vm.expectRevert();
        hyperlogueCreator.setAgencyFeePercentageThresholdForFundedHyperlogues(2000);

        vm.expectRevert();
        hyperlogueCreator.setMaxContributionFeePercentage(HyperlogueType.Funded, 1500);

        vm.stopPrank();
    }

    // =========================================================================
    // VIEW FUNCTION TESTS
    // =========================================================================

    function test_ViewFunctions_ReturnCorrectValues() public {
        // Test all view functions return expected initial values
        assertEq(hyperlogueCreator.getSigner(), signer);
        assertEq(hyperlogueCreator.getTreasury(), owner); // Initialized to owner
        (uint32 fundedFee, uint32 tokenExchangeFee) = hyperlogueCreator.getContributionFeePercentage();
        assertEq(fundedFee, 100);
        assertEq(tokenExchangeFee, 100);
        (uint96 fundedInitFee, uint96 unfundedInitFee, uint96 tokenExchangeInitFee) =
            hyperlogueCreator.getInitiatorPlatformFee();
        assertEq(fundedInitFee, 200000000000000);
        assertEq(unfundedInitFee, 200000000000000);
        assertEq(tokenExchangeInitFee, 200000000000000);
        (uint96 fundedPartFee, uint96 tokenExchangePartFee) = hyperlogueCreator.getParticipantPlatformFee();
        assertEq(fundedPartFee, 100000000000000);
        assertEq(tokenExchangePartFee, 100000000000000);
        assertEq(hyperlogueCreator.getFreeParticipantsForUnfundedHyperlogues(), 12);
        assertEq(hyperlogueCreator.getPerParticipantFeeForUnfundedHyperlogues(), 100000000000000);
        (uint32 fundedMin, uint32 unfundedMin, uint32 tokenExchangeMin) = hyperlogueCreator.getMinimumMaxParticipants();
        assertEq(fundedMin, 12);
        assertEq(unfundedMin, 12);
        assertEq(tokenExchangeMin, 12);
        (uint32 fundedOffset, uint32 unfundedOffset, uint32 tokenExchangeOffset) =
            hyperlogueCreator.getMinOffsetForSubmissionStart();
        assertEq(fundedOffset, 100);
        assertEq(unfundedOffset, 100);
        assertEq(tokenExchangeOffset, 100);
        (uint48 fundedDefGrace, uint48 unfundedDefGrace, uint48 tokenExchangeDefGrace) =
            hyperlogueCreator.getDefaultPostResultsGraceOffset();
        assertEq(fundedDefGrace, 1 days);
        assertEq(unfundedDefGrace, 1 days);
        assertEq(tokenExchangeDefGrace, 1 days);
        (uint48 fundedMaxGrace, uint48 unfundedMaxGrace, uint48 tokenExchangeMaxGrace) =
            hyperlogueCreator.getMaxPostResultsGraceOffset();
        assertEq(fundedMaxGrace, 1 weeks);
        assertEq(unfundedMaxGrace, 1 weeks);
        assertEq(tokenExchangeMaxGrace, 1 weeks);
        (uint256 fundedMax, uint256 tokenExchangeMax) = hyperlogueCreator.getMaxContributionFeePercentage();
        assertEq(fundedMax, 1000);
        assertEq(tokenExchangeMax, 1000);
        assertEq(hyperlogueCreator.getAgencyFeePercentageThresholdForFundedHyperlogues(), 1000);
    }
}
