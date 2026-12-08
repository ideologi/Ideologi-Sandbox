// SPDX-License-Identifier: AGPL-3.0-only
pragma solidity 0.8.26;

import "forge-std/Test.sol";
import "../src/HyperlogueCreator.sol";
import {TestToken} from "../src/TestToken.sol";
import {ERC1967Proxy} from "@openzeppelin/contracts/proxy/ERC1967/ERC1967Proxy.sol";

contract SignatureVerificationTest is Test {
    uint256 constant PERCENTAGE_BASE = 10_000;

    HyperlogueCreator public hyperlogueCreator;
    TestToken public usdc;
    TestToken public dai;

    address public owner = address(1);
    address public creator = address(2);

    address public signer = address(0x0d29F1B4A99D865f91FaeC4eaa46503970F21951);
    bytes32 public signerPrivateKey = 0x4c0883a69102937d6231471b5dbb6204fe512961708279bad8e7a866d14db74e;

    function setUp() public {
        HyperlogueCreator implementation = new HyperlogueCreator();

        vm.deal(owner, 1 ether);
        vm.deal(creator, 1 ether);

        ERC1967Proxy proxy = new ERC1967Proxy(
            address(implementation),
            abi.encodeCall(
                HyperlogueCreator.initialize,
                (
                    InitializeConfig({
                        owner: owner,
                        signer: signer,
                        upgrader: owner,
                        contributionFeePercentage: uint32(100),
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

        usdc = new TestToken("USDC", "USDC", 10_000_000 * 1e6);
        dai = new TestToken("DAI", "DAI", 10_000_000 * 1e18);

        dai.transfer(creator, 1_000_000 * 1e18);
        vm.prank(creator);
        dai.approve(address(hyperlogueCreator), type(uint256).max);
    }

    function _getDefaultHyperlogue() internal view returns (Hyperlogue memory) {
        return Hyperlogue({
            hyperlogueType: HyperlogueType.TokenExchange,
            creator: creator,
            payoutToken: address(dai),
            participantToken: address(usdc),
            payoutAmount: 10000 * 1e18,
            submissionStartTime: uint48(block.timestamp + 101),
            submissionEndTime: uint48(block.timestamp + 1000),
            maxReleaseTimeByAgent: uint48(block.timestamp + 2000),
            rewardClaimDate: uint48(block.timestamp + 3000),
            participantFee: 100 * 1e6,
            minimumParticipants: 2,
            agencyFeePercentage: 0,
            agencyFee: 0,
            contributionFee: 0,
            contributionFeePercentage: 0,
            contributionFeesClaimed: false,
            agencyFeesClaimed: false,
            maxParticipants: 100
        });
    }

    function _signHyperlogue(string memory id, Hyperlogue memory hl, uint256 deadline)
        internal
        view
        returns (bytes memory)
    {
        bytes32 digest = hyperlogueCreator.getCreateHyperlogueDigest(id, hl, deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(uint256(signerPrivateKey), digest);
        return abi.encodePacked(r, s, v);
    }

    function test_RevertWhen_TamperedParticipantFee() public {
        Hyperlogue memory hl = _getDefaultHyperlogue();
        uint256 deadline = block.timestamp + 1000;
        bytes memory signature = _signHyperlogue("tamper_fee", hl, deadline);

        hl.participantFee = 9999 * 1e6;
        uint256 tokensToSend = hl.payoutAmount + (hl.payoutAmount * 100) / PERCENTAGE_BASE;

        vm.prank(creator);
        vm.expectRevert(InvalidCreateSignature.selector);
        hyperlogueCreator.createHyperlogue{value: 0.0002 ether}("tamper_fee", signature, tokensToSend, deadline, hl);
    }

    function test_RevertWhen_TamperedParticipantToken() public {
        Hyperlogue memory hl = _getDefaultHyperlogue();
        uint256 deadline = block.timestamp + 1000;
        bytes memory signature = _signHyperlogue("tamper_token", hl, deadline);

        hl.participantToken = address(dai);
        uint256 tokensToSend = hl.payoutAmount + (hl.payoutAmount * 100) / PERCENTAGE_BASE;

        vm.prank(creator);
        vm.expectRevert(); // InvalidCreateSignature or ParticipantAndPayoutTokenMustBeDifferent
        hyperlogueCreator.createHyperlogue{value: 0.0002 ether}("tamper_token", signature, tokensToSend, deadline, hl);
    }

    function test_RevertWhen_TamperedMaxParticipants() public {
        Hyperlogue memory hl = _getDefaultHyperlogue();
        uint256 deadline = block.timestamp + 1000;
        bytes memory signature = _signHyperlogue("tamper_max", hl, deadline);

        hl.maxParticipants = 1;
        uint256 tokensToSend = hl.payoutAmount + (hl.payoutAmount * 100) / PERCENTAGE_BASE;

        vm.prank(creator);
        vm.expectRevert(InvalidCreateSignature.selector);
        hyperlogueCreator.createHyperlogue{value: 0.0002 ether}("tamper_max", signature, tokensToSend, deadline, hl);
    }

    function test_RevertWhen_TamperedHyperlogueType() public {
        Hyperlogue memory hl = _getDefaultHyperlogue();
        uint256 deadline = block.timestamp + 1000;
        bytes memory signature = _signHyperlogue("tamper_type", hl, deadline);

        hl.hyperlogueType = HyperlogueType.Funded;
        uint256 tokensToSend = hl.payoutAmount + (hl.payoutAmount * 100) / PERCENTAGE_BASE;

        vm.prank(creator);
        vm.expectRevert(InvalidCreateSignature.selector);
        hyperlogueCreator.createHyperlogue{value: 0.0002 ether}("tamper_type", signature, tokensToSend, deadline, hl);
    }

    function test_RevertWhen_TamperedAgencyFeePercentage() public {
        Hyperlogue memory hl = _getDefaultHyperlogue();
        uint256 deadline = block.timestamp + 1000;
        bytes memory signature = _signHyperlogue("tamper_agency", hl, deadline);

        hl.agencyFeePercentage = 5000;
        uint256 tokensToSend = hl.payoutAmount + (hl.payoutAmount * 100) / PERCENTAGE_BASE;

        vm.prank(creator);
        vm.expectRevert(InvalidCreateSignature.selector);
        hyperlogueCreator.createHyperlogue{value: 0.0002 ether}("tamper_agency", signature, tokensToSend, deadline, hl);
    }

    function test_RevertWhen_TamperedMinimumParticipants() public {
        Hyperlogue memory hl = _getDefaultHyperlogue();
        uint256 deadline = block.timestamp + 1000;
        bytes memory signature = _signHyperlogue("tamper_min", hl, deadline);

        hl.minimumParticipants = 1;
        uint256 tokensToSend = hl.payoutAmount + (hl.payoutAmount * 100) / PERCENTAGE_BASE;

        vm.prank(creator);
        vm.expectRevert(InvalidCreateSignature.selector);
        hyperlogueCreator.createHyperlogue{value: 0.0002 ether}("tamper_min", signature, tokensToSend, deadline, hl);
    }

    function test_RevertWhen_TamperedRewardClaimDate() public {
        Hyperlogue memory hl = _getDefaultHyperlogue();
        uint256 deadline = block.timestamp + 1000;
        bytes memory signature = _signHyperlogue("tamper_claim", hl, deadline);

        hl.rewardClaimDate = uint48(block.timestamp + 999999);
        uint256 tokensToSend = hl.payoutAmount + (hl.payoutAmount * 100) / PERCENTAGE_BASE;

        vm.prank(creator);
        vm.expectRevert(InvalidCreateSignature.selector);
        hyperlogueCreator.createHyperlogue{value: 0.0002 ether}("tamper_claim", signature, tokensToSend, deadline, hl);
    }

    function test_OriginalParamsStillWork() public {
        Hyperlogue memory hl = _getDefaultHyperlogue();
        uint256 deadline = block.timestamp + 1000;
        bytes memory signature = _signHyperlogue("legit", hl, deadline);

        uint256 tokensToSend = hl.payoutAmount + (hl.payoutAmount * 100) / PERCENTAGE_BASE;

        vm.prank(creator);
        hyperlogueCreator.createHyperlogue{value: 0.0002 ether}("legit", signature, tokensToSend, deadline, hl);

        assertEq(hyperlogueCreator.getHyperlogue("legit").creator, creator);
    }
}
