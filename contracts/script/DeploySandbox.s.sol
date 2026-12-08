// SPDX-License-Identifier: AGPL-3.0-only
pragma solidity 0.8.26;

import {Script, console2} from "forge-std/Script.sol";
import {ERC1967Proxy} from "@openzeppelin/contracts/proxy/ERC1967/ERC1967Proxy.sol";
import {HyperlogueCreator} from "../src/HyperlogueCreator.sol";
import {HyperlogueType, InitializeConfig} from "../src/structs/Structs.sol";

/// @notice Deploys HyperlogueCreator behind an ERC1967 proxy for the sandbox and applies the platform settings.
/// @dev Pass the deployer address with --sender and both the deployer and owner keys with --private-keys.
/// Reads SANDBOX_OWNER, SANDBOX_SIGNER, SANDBOX_UPGRADER and SANDBOX_PAYOUT_ROOT from the environment.
contract DeploySandbox is Script {
    bytes32 constant MAINTAINER_ROLE = keccak256("MAINTAINER_ROLE");
    bytes32 constant MODERATOR_ROLE = keccak256("MODERATOR_ROLE");
    bytes32 constant UPGRADER_ROLE = keccak256("UPGRADER_ROLE");

    uint256 constant MAX_CONTRIBUTION_FEE_PERCENTAGE = 1000;
    uint32 constant CONTRIBUTION_FEE_PERCENTAGE = 100;
    uint256 constant AGENCY_FEE_PERCENTAGE_THRESHOLD = 1000;

    uint32 constant MIN_OFFSET_FUNDED = 1 days;
    uint32 constant MIN_OFFSET_UNFUNDED = 1 days;
    uint32 constant MIN_OFFSET_TOKEN_EXCHANGE = 2 hours;

    uint96 constant INITIATOR_FEE_FUNDED = 0.0002 ether;
    uint96 constant INITIATOR_FEE_UNFUNDED = 0.00002 ether;
    uint96 constant INITIATOR_FEE_TOKEN_EXCHANGE = 0.00002 ether;

    uint96 constant PARTICIPANT_FEE_FUNDED = 0.0001 ether;
    uint96 constant PARTICIPANT_FEE_TOKEN_EXCHANGE = 0.00001 ether;

    uint96 constant INITIATOR_PERIPHERY_FEE = 0.000002 ether;

    uint96 constant PER_PARTICIPANT_FEE_UNFUNDED = 0.00001 ether;
    uint32 constant FREE_PARTICIPANTS_UNFUNDED = 12;
    uint32 constant MINIMUM_MAX_PARTICIPANTS = 12;

    uint48 constant MAX_POST_RESULTS_GRACE_OFFSET = 1 weeks;
    uint48 constant DEFAULT_POST_RESULTS_GRACE_OFFSET = 1 days;
    uint48 constant MAX_REWARD_CLAIM_OFFSET = 180 days;

    function run() external returns (HyperlogueCreator creator) {
        address deployer = msg.sender;
        require(deployer != DEFAULT_SENDER, "Pass the deployer address with --sender");

        address owner = _readAddress("SANDBOX_OWNER");
        address signer = _readAddress("SANDBOX_SIGNER");
        address upgrader = _readAddress("SANDBOX_UPGRADER");
        address payoutRoot = _readAddress("SANDBOX_PAYOUT_ROOT");

        vm.startBroadcast(deployer);
        HyperlogueCreator implementation = new HyperlogueCreator();
        InitializeConfig memory config = InitializeConfig({
            owner: owner,
            signer: signer,
            upgrader: upgrader,
            contributionFeePercentage: CONTRIBUTION_FEE_PERCENTAGE,
            minOffsetStartForSubmission: MIN_OFFSET_TOKEN_EXCHANGE,
            initiatorPlatformFee: INITIATOR_FEE_UNFUNDED,
            participantPlatformFee: PARTICIPANT_FEE_TOKEN_EXCHANGE,
            initiatorPeripheryPlatformFee: INITIATOR_PERIPHERY_FEE,
            perParticipantFeeForUnfundedHyperlogues: PER_PARTICIPANT_FEE_UNFUNDED
        });
        ERC1967Proxy proxy =
            new ERC1967Proxy(address(implementation), abi.encodeCall(HyperlogueCreator.initialize, (config)));
        vm.stopBroadcast();

        creator = HyperlogueCreator(address(proxy));

        vm.startBroadcast(owner);
        _configure(creator, payoutRoot);
        vm.stopBroadcast();

        _checkAccess(creator, owner, signer, upgrader, payoutRoot);
        _checkFeePercentages(creator);
        _checkPlatformFees(creator);
        _checkParticipantLimits(creator);
        _checkTimeOffsets(creator);

        console2.log("HyperlogueCreator proxy:", address(creator));
        console2.log("HyperlogueCreator implementation:", address(implementation));
    }

    function _configure(HyperlogueCreator creator, address payoutRoot) internal {
        creator.setResultPostRelayer(payoutRoot);
        creator.setAgencyFeePercentageThresholdForFundedHyperlogues(AGENCY_FEE_PERCENTAGE_THRESHOLD);

        creator.setMaxContributionFeePercentage(HyperlogueType.Funded, MAX_CONTRIBUTION_FEE_PERCENTAGE);
        creator.setMaxContributionFeePercentage(HyperlogueType.TokenExchange, MAX_CONTRIBUTION_FEE_PERCENTAGE);
        creator.setContributionFeePercentage(HyperlogueType.Funded, CONTRIBUTION_FEE_PERCENTAGE);
        creator.setContributionFeePercentage(HyperlogueType.TokenExchange, CONTRIBUTION_FEE_PERCENTAGE);

        creator.setMinOffsetForSubmissionStart(HyperlogueType.Funded, MIN_OFFSET_FUNDED);
        creator.setMinOffsetForSubmissionStart(HyperlogueType.Unfunded, MIN_OFFSET_UNFUNDED);
        creator.setMinOffsetForSubmissionStart(HyperlogueType.TokenExchange, MIN_OFFSET_TOKEN_EXCHANGE);

        creator.setInitiatorPlatformFee(HyperlogueType.Funded, INITIATOR_FEE_FUNDED);
        creator.setInitiatorPlatformFee(HyperlogueType.Unfunded, INITIATOR_FEE_UNFUNDED);
        creator.setInitiatorPlatformFee(HyperlogueType.TokenExchange, INITIATOR_FEE_TOKEN_EXCHANGE);

        creator.setParticipantPlatformFee(HyperlogueType.Funded, PARTICIPANT_FEE_FUNDED);
        creator.setParticipantPlatformFee(HyperlogueType.TokenExchange, PARTICIPANT_FEE_TOKEN_EXCHANGE);

        creator.setInitiatorPeripheryPlatformFee(HyperlogueType.Funded, INITIATOR_PERIPHERY_FEE);
        creator.setInitiatorPeripheryPlatformFee(HyperlogueType.Unfunded, INITIATOR_PERIPHERY_FEE);
        creator.setInitiatorPeripheryPlatformFee(HyperlogueType.TokenExchange, INITIATOR_PERIPHERY_FEE);

        creator.setPerParticipantFeeForUnfundedHyperlogues(PER_PARTICIPANT_FEE_UNFUNDED);
        creator.setFreeParticipantsForUnfundedHyperlogues(FREE_PARTICIPANTS_UNFUNDED);

        creator.setMinimumMaxParticipants(HyperlogueType.Funded, MINIMUM_MAX_PARTICIPANTS);
        creator.setMinimumMaxParticipants(HyperlogueType.Unfunded, MINIMUM_MAX_PARTICIPANTS);
        creator.setMinimumMaxParticipants(HyperlogueType.TokenExchange, MINIMUM_MAX_PARTICIPANTS);

        creator.setMaxPostResultsGraceOffset(HyperlogueType.Funded, MAX_POST_RESULTS_GRACE_OFFSET);
        creator.setMaxPostResultsGraceOffset(HyperlogueType.Unfunded, MAX_POST_RESULTS_GRACE_OFFSET);
        creator.setMaxPostResultsGraceOffset(HyperlogueType.TokenExchange, MAX_POST_RESULTS_GRACE_OFFSET);
        creator.setDefaultPostResultsGraceOffset(HyperlogueType.Funded, DEFAULT_POST_RESULTS_GRACE_OFFSET);
        creator.setDefaultPostResultsGraceOffset(HyperlogueType.Unfunded, DEFAULT_POST_RESULTS_GRACE_OFFSET);
        creator.setDefaultPostResultsGraceOffset(HyperlogueType.TokenExchange, DEFAULT_POST_RESULTS_GRACE_OFFSET);

        creator.setMaxRewardClaimOffsetForTokenExchangeHyperlogues(MAX_REWARD_CLAIM_OFFSET);
    }

    function _checkAccess(
        HyperlogueCreator creator,
        address owner,
        address signer,
        address upgrader,
        address payoutRoot
    ) internal view {
        require(creator.getSigner() == signer, "signer");
        require(creator.getTreasury() == owner, "treasury");
        require(creator.getResultPostRelayer() == payoutRoot, "payout root relayer");
        require(creator.hasRole(creator.DEFAULT_ADMIN_ROLE(), owner), "owner admin role");
        require(creator.hasRole(MAINTAINER_ROLE, owner), "owner maintainer role");
        require(creator.hasRole(MODERATOR_ROLE, owner), "owner moderator role");
        require(creator.hasRole(UPGRADER_ROLE, upgrader), "upgrader role");
    }

    function _checkFeePercentages(HyperlogueCreator creator) internal view {
        require(
            creator.getAgencyFeePercentageThresholdForFundedHyperlogues() == AGENCY_FEE_PERCENTAGE_THRESHOLD,
            "agency fee threshold"
        );

        (uint256 fundedMaxFee, uint256 tokenExchangeMaxFee) = creator.getMaxContributionFeePercentage();
        require(
            fundedMaxFee == MAX_CONTRIBUTION_FEE_PERCENTAGE && tokenExchangeMaxFee == MAX_CONTRIBUTION_FEE_PERCENTAGE,
            "max contribution fee"
        );

        (uint32 fundedFee, uint32 tokenExchangeFee) = creator.getContributionFeePercentage();
        require(
            fundedFee == CONTRIBUTION_FEE_PERCENTAGE && tokenExchangeFee == CONTRIBUTION_FEE_PERCENTAGE,
            "contribution fee"
        );
    }

    function _checkPlatformFees(HyperlogueCreator creator) internal view {
        (uint96 fundedInitiator, uint96 unfundedInitiator, uint96 tokenExchangeInitiator) =
            creator.getInitiatorPlatformFee();
        require(
            fundedInitiator == INITIATOR_FEE_FUNDED && unfundedInitiator == INITIATOR_FEE_UNFUNDED
                && tokenExchangeInitiator == INITIATOR_FEE_TOKEN_EXCHANGE,
            "initiator platform fee"
        );

        (uint96 fundedParticipant, uint96 tokenExchangeParticipant) = creator.getParticipantPlatformFee();
        require(
            fundedParticipant == PARTICIPANT_FEE_FUNDED && tokenExchangeParticipant == PARTICIPANT_FEE_TOKEN_EXCHANGE,
            "participant platform fee"
        );

        (uint96 fundedPeriphery, uint96 unfundedPeriphery, uint96 tokenExchangePeriphery) =
            creator.getInitiatorPeripheryPlatformFee();
        require(
            fundedPeriphery == INITIATOR_PERIPHERY_FEE && unfundedPeriphery == INITIATOR_PERIPHERY_FEE
                && tokenExchangePeriphery == INITIATOR_PERIPHERY_FEE,
            "initiator periphery platform fee"
        );

        require(
            creator.getPerParticipantFeeForUnfundedHyperlogues() == PER_PARTICIPANT_FEE_UNFUNDED, "per participant fee"
        );
    }

    function _checkParticipantLimits(HyperlogueCreator creator) internal view {
        require(creator.getFreeParticipantsForUnfundedHyperlogues() == FREE_PARTICIPANTS_UNFUNDED, "free participants");

        (uint32 fundedMin, uint32 unfundedMin, uint32 tokenExchangeMin) = creator.getMinimumMaxParticipants();
        require(
            fundedMin == MINIMUM_MAX_PARTICIPANTS && unfundedMin == MINIMUM_MAX_PARTICIPANTS
                && tokenExchangeMin == MINIMUM_MAX_PARTICIPANTS,
            "minimum max participants"
        );
    }

    function _checkTimeOffsets(HyperlogueCreator creator) internal view {
        (uint32 fundedOffset, uint32 unfundedOffset, uint32 tokenExchangeOffset) =
            creator.getMinOffsetForSubmissionStart();
        require(
            fundedOffset == MIN_OFFSET_FUNDED && unfundedOffset == MIN_OFFSET_UNFUNDED
                && tokenExchangeOffset == MIN_OFFSET_TOKEN_EXCHANGE,
            "min offset for submission start"
        );

        (uint48 fundedMaxGrace, uint48 unfundedMaxGrace, uint48 tokenExchangeMaxGrace) =
            creator.getMaxPostResultsGraceOffset();
        require(
            fundedMaxGrace == MAX_POST_RESULTS_GRACE_OFFSET && unfundedMaxGrace == MAX_POST_RESULTS_GRACE_OFFSET
                && tokenExchangeMaxGrace == MAX_POST_RESULTS_GRACE_OFFSET,
            "max post results grace offset"
        );

        (uint48 fundedGrace, uint48 unfundedGrace, uint48 tokenExchangeGrace) =
            creator.getDefaultPostResultsGraceOffset();
        require(
            fundedGrace == DEFAULT_POST_RESULTS_GRACE_OFFSET && unfundedGrace == DEFAULT_POST_RESULTS_GRACE_OFFSET
                && tokenExchangeGrace == DEFAULT_POST_RESULTS_GRACE_OFFSET,
            "default post results grace offset"
        );

        require(
            creator.getMaxRewardClaimOffsetForTokenExchangeHyperlogues() == MAX_REWARD_CLAIM_OFFSET,
            "max reward claim offset"
        );
    }

    function _readAddress(string memory name) internal view returns (address value) {
        value = vm.envAddress(name);
        require(value != address(0), string.concat(name, " is the zero address"));
    }
}
