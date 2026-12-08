// SPDX-License-Identifier: AGPL-3.0-only
pragma solidity 0.8.26;

import {BitMaps} from "@openzeppelin/contracts/utils/structs/BitMaps.sol";
import {EnumerableSet} from "@openzeppelin/contracts/utils/structs/EnumerableSet.sol";
import {Initializable} from "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import {EIP712Upgradeable} from "@openzeppelin/contracts-upgradeable/utils/cryptography/EIP712Upgradeable.sol";
import {UUPSUpgradeable} from "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";
import {AccessControlUpgradeable} from "@openzeppelin/contracts-upgradeable/access/AccessControlUpgradeable.sol";
import {ReentrancyGuardUpgradeable} from "@openzeppelin/contracts-upgradeable/utils/ReentrancyGuardUpgradeable.sol";
import {SignatureChecker} from "@openzeppelin/contracts/utils/cryptography/SignatureChecker.sol";
import {FundedHyperlogue} from "./libraries/FundedHyperlogue.sol";
import {UnfundedHyperlogue} from "./libraries/UnfundedHyperlogue.sol";
import {TokenExchangeHyperlogue} from "./libraries/TokenExchangeHyperlogue.sol";
import "./errors/Errors.sol";
import "./events/Events.sol";
import "./structs/Structs.sol";

contract HyperlogueCreator is
    Initializable,
    EIP712Upgradeable,
    UUPSUpgradeable,
    AccessControlUpgradeable,
    ReentrancyGuardUpgradeable
{
    using BitMaps for BitMaps.BitMap;
    using EnumerableSet for EnumerableSet.AddressSet;

    string public constant VERSION = "1.0.0";

    /// @custom:storage-location erc7201:HyperlogueCreator.storage
    // keccak256(abi.encode(uint256(keccak256("HyperlogueCreator.storage")) - 1)) & ~bytes32(uint256(0xff));
    bytes32 constant STORAGE_SLOT = 0x009879b60cd4b26d8537969222eb690900f0d8cb512f68723264d60fb34e2700;

    // keccak256(abi.encodePacked("MAINTAINER_ROLE"))
    bytes32 constant MAINTAINER_ROLE = 0x339759585899103d2ace64958e37e18ccb0504652c81d4a1b8aa80fe2126ab95;

    // keccak256(abi.encodePacked("MODERATOR_ROLE"))
    bytes32 constant MODERATOR_ROLE = 0x71f3d55856e4058ed06ee057d79ada615f65cdf5f9ee88181b914225088f834f;

    // keccak256(abi.encodePacked("UPGRADER_ROLE"))
    bytes32 constant UPGRADER_ROLE = 0x189ab7a9244df0848122154315af71fe140f3db0fe014031783b0946b8c9d2e3;

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    /// @notice Initializes the contract
    /// @param config The configuration for the contract initialization
    function initialize(InitializeConfig calldata config) public initializer {
        Storage storage store = getStorage();
        store.signer = config.signer;
        store.treasury = config.owner;

        uint256 maxContributionFeePercentage = 1000;
        if (config.contributionFeePercentage > maxContributionFeePercentage) {
            _revert(ContributionFeePercentageOutOfRange.selector);
        }

        store.fundedHyperlogueConfig = FundedHyperlogueConfig({
            contributionFeePercentage: config.contributionFeePercentage,
            minOffsetForSubmissionStart: config.minOffsetStartForSubmission,
            initiatorPlatformFee: config.initiatorPlatformFee,
            initiatorPeripheryPlatformFee: config.initiatorPeripheryPlatformFee,
            participantPlatformFee: config.participantPlatformFee,
            MAX_CONTRIBUTION_FEE_PERCENTAGE: maxContributionFeePercentage,
            AGENCY_FEE_PERCENTAGE_THRESHOLD: 1000,
            DEFAULT_POST_RESULTS_GRACE_OFFSET: 1 days,
            MAX_POST_RESULTS_GRACE_OFFSET: 1 weeks,
            minimumMaxParticipants: 12
        });

        store.unfundedHyperlogueConfig = UnfundedHyperlogueConfig({
            minOffsetForSubmissionStart: config.minOffsetStartForSubmission,
            initiatorPlatformFee: config.initiatorPlatformFee,
            initiatorPeripheryPlatformFee: config.initiatorPeripheryPlatformFee,
            DEFAULT_POST_RESULTS_GRACE_OFFSET: 1 days,
            MAX_POST_RESULTS_GRACE_OFFSET: 1 weeks,
            freeParticipantCount: 12,
            perExtraParticipantFee: config.perParticipantFeeForUnfundedHyperlogues,
            minimumMaxParticipants: 12
        });

        store.tokenExchangeHyperlogueConfig = TokenExchangeHyperlogueConfig({
            contributionFeePercentage: config.contributionFeePercentage,
            minOffsetForSubmissionStart: config.minOffsetStartForSubmission,
            initiatorPlatformFee: config.initiatorPlatformFee,
            initiatorPeripheryPlatformFee: config.initiatorPeripheryPlatformFee,
            participantPlatformFee: config.participantPlatformFee,
            MAX_CONTRIBUTION_FEE_PERCENTAGE: maxContributionFeePercentage,
            DEFAULT_POST_RESULTS_GRACE_OFFSET: 1 days,
            MAX_POST_RESULTS_GRACE_OFFSET: 1 weeks,
            MAX_REWARD_CLAIM_OFFSET: 180 days,
            minimumMaxParticipants: 12
        });

        __EIP712_init("HyperlogueCreator", "1.0");
        __UUPSUpgradeable_init();
        __AccessControl_init();
        __ReentrancyGuard_init();
        _grantRole(DEFAULT_ADMIN_ROLE, config.owner);
        _grantRole(MAINTAINER_ROLE, config.owner);
        _grantRole(MODERATOR_ROLE, config.owner);
        _grantRole(UPGRADER_ROLE, config.upgrader);
    }

    //-----------------------------------------------------------------------------------
    // Public functions
    //-----------------------------------------------------------------------------------

    /// @notice Creates a new Hyperlogue
    /// @param id The id of the Hyperlogue
    /// @param signature The signature of the Hyperlogue from the backend to ensure the data is valid
    /// @param hyperlogue The Hyperlogue struct
    /// @param tokenAmountToSend The amount of tokens to send to the contract
    function createHyperlogue(
        string calldata id,
        bytes calldata signature,
        uint256 tokenAmountToSend,
        uint256 signatureDeadline,
        Hyperlogue memory hyperlogue
    ) public payable nonReentrant {
        Storage storage store = getStorage();
        {
            bytes32 digest = getCreateHyperlogueDigest(id, hyperlogue, signatureDeadline);
            if (!SignatureChecker.isValidSignatureNow(store.signer, digest, signature)) {
                _revert(InvalidCreateSignature.selector);
            }
            if (block.timestamp > signatureDeadline) {
                _revert(DeadlineInPast.selector);
            }
        }

        if (hyperlogue.hyperlogueType == HyperlogueType.Funded) {
            FundedHyperlogue.createHyperlogue(id, hyperlogue, store, tokenAmountToSend);
        } else if (hyperlogue.hyperlogueType == HyperlogueType.Unfunded) {
            UnfundedHyperlogue.createHyperlogue(id, hyperlogue, store);
        } else if (hyperlogue.hyperlogueType == HyperlogueType.TokenExchange) {
            TokenExchangeHyperlogue.createHyperlogue(id, hyperlogue, store, tokenAmountToSend);
        }
    }

    /// @notice Increases the max participants for a hyperlogue
    /// @param id The id of the Hyperlogue
    /// @param newMaxParticipants The new maximum number of participants
    function increaseMaxParticipants(string calldata id, uint32 newMaxParticipants) public payable {
        Storage storage store = getStorage();
        Hyperlogue memory hyperlogue = store.hyperlogues[id];

        if (hyperlogue.hyperlogueType == HyperlogueType.Funded) {
            FundedHyperlogue.increaseMaxParticipants(id, newMaxParticipants, store);
        } else if (hyperlogue.hyperlogueType == HyperlogueType.Unfunded) {
            UnfundedHyperlogue.increaseMaxParticipants(id, newMaxParticipants, store);
        } else if (hyperlogue.hyperlogueType == HyperlogueType.TokenExchange) {
            TokenExchangeHyperlogue.increaseMaxParticipants(id, newMaxParticipants, store);
        }
    }

    /// @notice Allows creator to increase their contribution before submission end time
    /// @param id The id of the Hyperlogue
    /// @param additionalPayoutAmount The additional payout amount to add (excluding fees)
    /// @param tokenAmountToSend The total amount of tokens to send (including fees)
    function increaseCreatorContribution(string calldata id, uint256 additionalPayoutAmount, uint256 tokenAmountToSend)
        public
        payable
        nonReentrant
    {
        Storage storage store = getStorage();
        Hyperlogue memory hyperlogue = store.hyperlogues[id];

        if (hyperlogue.hyperlogueType == HyperlogueType.Funded) {
            FundedHyperlogue.increaseCreatorContribution(id, additionalPayoutAmount, tokenAmountToSend, store);
        } else if (hyperlogue.hyperlogueType == HyperlogueType.Unfunded) {
            _revert(IncorrectHyperlogueType.selector);
        } else if (hyperlogue.hyperlogueType == HyperlogueType.TokenExchange) {
            TokenExchangeHyperlogue.increaseCreatorContribution(id, additionalPayoutAmount, tokenAmountToSend, store);
        }
    }

    /// @notice Join the Hyperlogue
    /// @param id - The id of the Hyperlogue
    /// @param tokensToSend - The amount of ERC20 tokens to send
    /// @param signature - The signature of the Join from the backend to ensure the data is valid
    /// @param signatureDeadline - The deadline till which the signature is valid
    function joinHyperlogue(string calldata id, uint256 tokensToSend, bytes memory signature, uint256 signatureDeadline)
        public
        payable
        nonReentrant
    {
        Storage storage store = getStorage();
        Hyperlogue memory hyperlogue = store.hyperlogues[id];

        {
            bytes32 digest = getJoinHyperlogueDigest(id, msg.sender, signatureDeadline);
            if (!SignatureChecker.isValidSignatureNow(store.signer, digest, signature)) {
                _revert(InvalidJoinSignature.selector);
            }
            if (block.timestamp > signatureDeadline) {
                _revert(DeadlineInPast.selector);
            }
        }

        if (hyperlogue.hyperlogueType == HyperlogueType.Funded) {
            FundedHyperlogue.joinHyperlogue(id, tokensToSend, store);
        } else if (hyperlogue.hyperlogueType == HyperlogueType.Unfunded) {
            UnfundedHyperlogue.joinHyperlogue(id, store);
        } else if (hyperlogue.hyperlogueType == HyperlogueType.TokenExchange) {
            TokenExchangeHyperlogue.joinHyperlogue(id, tokensToSend, store);
        }
    }

    /// @notice Claims the payout from a Hyperlogue
    /// @param id The id of the Hyperlogue
    /// @param startIndex The index to start refunding from
    /// @param batchSize The number of participants to refund in this batch
    /// @param attemptCreatorRefund Whether to attempt refunding the creator
    function refundHyperlogue(string calldata id, uint256 startIndex, uint256 batchSize, bool attemptCreatorRefund)
        public
    {
        Storage storage store = getStorage();
        Hyperlogue memory hyperlogue = store.hyperlogues[id];
        if (hyperlogue.hyperlogueType == HyperlogueType.Funded) {
            FundedHyperlogue.refundHyperlogue(id, startIndex, batchSize, attemptCreatorRefund, store);
        } else if (hyperlogue.hyperlogueType == HyperlogueType.Unfunded) {
            _revert(IncorrectHyperlogueType.selector);
        } else if (hyperlogue.hyperlogueType == HyperlogueType.TokenExchange) {
            TokenExchangeHyperlogue.refundHyperlogue(id, startIndex, batchSize, attemptCreatorRefund, store);
        }
    }

    /// @notice Sets the payout root of a Hyperlogue
    /// @param id The id of the Hyperlogue
    /// @param payoutRoot The payout root of the Hyperlogue
    /// @param signature The signature of the payout root.
    /// -  The signature must be signed by the backend signer to enforce the correct data is posted
    function postPayoutRoot(string calldata id, bytes32 payoutRoot, bytes calldata signature) public {
        Storage storage store = getStorage();
        if (!SignatureChecker.isValidSignatureNow(store.signer, getMerkleRootDigest(id, payoutRoot), signature)) {
            _revert(InvalidMerkleRootSignature.selector);
        }

        Hyperlogue memory hyperlogue = store.hyperlogues[id];

        if (hyperlogue.hyperlogueType == HyperlogueType.Funded) {
            FundedHyperlogue.postPayoutRoot(id, payoutRoot, store);
        } else if (hyperlogue.hyperlogueType == HyperlogueType.Unfunded) {
            _revert(IncorrectHyperlogueType.selector);
        } else if (hyperlogue.hyperlogueType == HyperlogueType.TokenExchange) {
            TokenExchangeHyperlogue.postPayoutRoot(id, payoutRoot, store);
        }
    }

    /// @notice Claims the payout from a Hyperlogue
    /// @param id The id of the Hyperlogue
    /// @param amount The amount to claim
    /// @param proof The Merkle proof
    /// @param toAddress The address to send the payout to
    function claimFromHyperlogue(string memory id, uint256 amount, bytes32[] calldata proof, address toAddress)
        external
    {
        Storage storage store = getStorage();
        Hyperlogue memory hyperlogue = store.hyperlogues[id];

        if (hyperlogue.hyperlogueType == HyperlogueType.Funded) {
            FundedHyperlogue.claimFromHyperlogue(store, id, amount, proof, toAddress);
        } else if (hyperlogue.hyperlogueType == HyperlogueType.Unfunded) {
            _revert(IncorrectHyperlogueType.selector);
        } else if (hyperlogue.hyperlogueType == HyperlogueType.TokenExchange) {
            TokenExchangeHyperlogue.claimFromHyperlogue(store, id, amount, proof, toAddress);
        }
    }

    /// @notice Claims contribution and agency fees from a Hyperlogue
    /// @param id The id of the Hyperlogue to claim fees from
    /// @dev Requires that the payout root has been posted
    /// @dev Requires that the minimum number of participants has been reached
    /// @dev Transfers contribution and agency fees to the owner if not already claimed
    function claimFeesFromHyperlogue(string memory id) external {
        Storage storage store = getStorage();
        Hyperlogue memory hyperlogue = store.hyperlogues[id];

        if (hyperlogue.hyperlogueType == HyperlogueType.Funded) {
            FundedHyperlogue.claimFeesFromHyperlogue(store, id);
        } else if (hyperlogue.hyperlogueType == HyperlogueType.Unfunded) {
            _revert(IncorrectHyperlogueType.selector);
        } else if (hyperlogue.hyperlogueType == HyperlogueType.TokenExchange) {
            TokenExchangeHyperlogue.claimFeesFromHyperlogue(store, id);
        }
    }

    //-----------------------------------------------------------------------------------
    // Moderator functions
    //-----------------------------------------------------------------------------------

    /// @notice Rejects a Hyperlogue before submission starts
    /// @dev Only callable by MODERATOR_ROLE. Refunds creator if funded.
    /// @param id The id of the Hyperlogue to reject
    function rejectHyperlogue(string calldata id) public onlyRole(MODERATOR_ROLE) {
        Storage storage store = getStorage();
        Hyperlogue memory hyperlogue = store.hyperlogues[id];
        if (hyperlogue.hyperlogueType == HyperlogueType.Funded) {
            FundedHyperlogue.rejectHyperlogue(id, store);
        } else if (hyperlogue.hyperlogueType == HyperlogueType.Unfunded) {
            UnfundedHyperlogue.rejectHyperlogue(id, store);
        } else if (hyperlogue.hyperlogueType == HyperlogueType.TokenExchange) {
            TokenExchangeHyperlogue.rejectHyperlogue(id, store);
        }
    }

    //-----------------------------------------------------------------------------------
    // Admin functions
    //-----------------------------------------------------------------------------------

    /// @notice Sets the signer of the contract
    /// @param _signer The new signer
    function setSigner(address _signer) public onlyRole(DEFAULT_ADMIN_ROLE) {
        getStorage().signer = _signer;
        emit SignerChanged(_signer);
    }

    function setResultPostRelayer(address _resultPostRelayer) public onlyRole(DEFAULT_ADMIN_ROLE) {
        getStorage().resultPostRelayer = _resultPostRelayer;
        emit ResultPostRelayerChanged(_resultPostRelayer);
    }

    function setTreasury(address _treasury) public onlyRole(DEFAULT_ADMIN_ROLE) {
        getStorage().treasury = _treasury;
        emit TreasuryChanged(_treasury);
    }

    function setAgencyFeePercentageThresholdForFundedHyperlogues(uint256 _agencyFeePercentageThreshold)
        public
        onlyRole(DEFAULT_ADMIN_ROLE)
    {
        getStorage().fundedHyperlogueConfig.AGENCY_FEE_PERCENTAGE_THRESHOLD = _agencyFeePercentageThreshold;
        emit AgencyFeePercentageThresholdChanged(_agencyFeePercentageThreshold);
    }

    function setMaxContributionFeePercentage(HyperlogueType hyperlogueType, uint256 _maxContributionFeePercentage)
        public
        onlyRole(DEFAULT_ADMIN_ROLE)
    {
        Storage storage store = getStorage();

        if (hyperlogueType == HyperlogueType.Funded) {
            store.fundedHyperlogueConfig.MAX_CONTRIBUTION_FEE_PERCENTAGE = _maxContributionFeePercentage;
            emit MaxContributionFeePercentageChanged(HyperlogueType.Funded, _maxContributionFeePercentage);
        } else if (hyperlogueType == HyperlogueType.TokenExchange) {
            store.tokenExchangeHyperlogueConfig.MAX_CONTRIBUTION_FEE_PERCENTAGE = _maxContributionFeePercentage;
            emit MaxContributionFeePercentageChanged(HyperlogueType.TokenExchange, _maxContributionFeePercentage);
        } else {
            _revert(IncorrectHyperlogueType.selector);
        }
    }

    //-----------------------------------------------------------------------------------
    // Maintainer functions
    //-----------------------------------------------------------------------------------

    function setContributionFeePercentage(HyperlogueType hyperlogueType, uint32 _contributionFeePercentage)
        public
        onlyRole(MAINTAINER_ROLE)
    {
        Storage storage store = getStorage();

        if (hyperlogueType == HyperlogueType.Funded) {
            if (_contributionFeePercentage > store.fundedHyperlogueConfig.MAX_CONTRIBUTION_FEE_PERCENTAGE) {
                _revert(ContributionFeePercentageOutOfRange.selector);
            }
            store.fundedHyperlogueConfig.contributionFeePercentage = _contributionFeePercentage;
            emit ContributionFeePercentageChanged(HyperlogueType.Funded, _contributionFeePercentage);
        } else if (hyperlogueType == HyperlogueType.TokenExchange) {
            if (_contributionFeePercentage > store.tokenExchangeHyperlogueConfig.MAX_CONTRIBUTION_FEE_PERCENTAGE) {
                _revert(ContributionFeePercentageOutOfRange.selector);
            }
            store.tokenExchangeHyperlogueConfig.contributionFeePercentage = _contributionFeePercentage;
            emit ContributionFeePercentageChanged(HyperlogueType.TokenExchange, _contributionFeePercentage);
        } else {
            _revert(IncorrectHyperlogueType.selector);
        }
    }

    function setInitiatorPlatformFee(HyperlogueType hyperlogueType, uint96 _initiatorPlatformFee)
        public
        onlyRole(MAINTAINER_ROLE)
    {
        Storage storage store = getStorage();

        if (hyperlogueType == HyperlogueType.Funded) {
            store.fundedHyperlogueConfig.initiatorPlatformFee = _initiatorPlatformFee;
            emit InitiatorPlatformFeeChanged(HyperlogueType.Funded, _initiatorPlatformFee);
        } else if (hyperlogueType == HyperlogueType.Unfunded) {
            store.unfundedHyperlogueConfig.initiatorPlatformFee = _initiatorPlatformFee;
            emit InitiatorPlatformFeeChanged(HyperlogueType.Unfunded, _initiatorPlatformFee);
        } else if (hyperlogueType == HyperlogueType.TokenExchange) {
            store.tokenExchangeHyperlogueConfig.initiatorPlatformFee = _initiatorPlatformFee;
            emit InitiatorPlatformFeeChanged(HyperlogueType.TokenExchange, _initiatorPlatformFee);
        }
    }

    function setParticipantPlatformFee(HyperlogueType hyperlogueType, uint96 _participantPlatformFee)
        public
        onlyRole(MAINTAINER_ROLE)
    {
        Storage storage store = getStorage();

        if (hyperlogueType == HyperlogueType.Funded) {
            store.fundedHyperlogueConfig.participantPlatformFee = _participantPlatformFee;
            emit ParticipantPlatformFeeChanged(HyperlogueType.Funded, _participantPlatformFee);
        } else if (hyperlogueType == HyperlogueType.TokenExchange) {
            store.tokenExchangeHyperlogueConfig.participantPlatformFee = _participantPlatformFee;
            emit ParticipantPlatformFeeChanged(HyperlogueType.TokenExchange, _participantPlatformFee);
        } else {
            _revert(IncorrectHyperlogueType.selector);
        }
    }

    function setInitiatorPeripheryPlatformFee(HyperlogueType hyperlogueType, uint96 _initiatorPeripheryPlatformFee)
        public
        onlyRole(MAINTAINER_ROLE)
    {
        Storage storage store = getStorage();

        if (hyperlogueType == HyperlogueType.Funded) {
            store.fundedHyperlogueConfig.initiatorPeripheryPlatformFee = _initiatorPeripheryPlatformFee;
            emit InitiatorPeripheryPlatformFeeChanged(HyperlogueType.Funded, _initiatorPeripheryPlatformFee);
        } else if (hyperlogueType == HyperlogueType.Unfunded) {
            store.unfundedHyperlogueConfig.initiatorPeripheryPlatformFee = _initiatorPeripheryPlatformFee;
            emit InitiatorPeripheryPlatformFeeChanged(HyperlogueType.Unfunded, _initiatorPeripheryPlatformFee);
        } else if (hyperlogueType == HyperlogueType.TokenExchange) {
            store.tokenExchangeHyperlogueConfig.initiatorPeripheryPlatformFee = _initiatorPeripheryPlatformFee;
            emit InitiatorPeripheryPlatformFeeChanged(HyperlogueType.TokenExchange, _initiatorPeripheryPlatformFee);
        }
    }

    function setFreeParticipantsForUnfundedHyperlogues(uint32 _freeSlots) public onlyRole(MAINTAINER_ROLE) {
        getStorage().unfundedHyperlogueConfig.freeParticipantCount = _freeSlots;
        emit FreeParticipantsForUnfundedHyperloguesChanged(_freeSlots);
    }

    function setPerParticipantFeeForUnfundedHyperlogues(uint96 _paidParticipantFee) public onlyRole(MAINTAINER_ROLE) {
        getStorage().unfundedHyperlogueConfig.perExtraParticipantFee = _paidParticipantFee;
        emit PerParticipantFeeForUnfundedHyperloguesChanged(_paidParticipantFee);
    }

    function setMinOffsetForSubmissionStart(HyperlogueType hyperlogueType, uint32 _minOffsetForSubmissionStart)
        public
        onlyRole(MAINTAINER_ROLE)
    {
        Storage storage store = getStorage();

        if (hyperlogueType == HyperlogueType.Funded) {
            store.fundedHyperlogueConfig.minOffsetForSubmissionStart = _minOffsetForSubmissionStart;
            emit MinOffsetStartChange(HyperlogueType.Funded, _minOffsetForSubmissionStart);
        } else if (hyperlogueType == HyperlogueType.Unfunded) {
            store.unfundedHyperlogueConfig.minOffsetForSubmissionStart = _minOffsetForSubmissionStart;
            emit MinOffsetStartChange(HyperlogueType.Unfunded, _minOffsetForSubmissionStart);
        } else if (hyperlogueType == HyperlogueType.TokenExchange) {
            store.tokenExchangeHyperlogueConfig.minOffsetForSubmissionStart = _minOffsetForSubmissionStart;
            emit MinOffsetStartChange(HyperlogueType.TokenExchange, _minOffsetForSubmissionStart);
        }
    }

    function setDefaultPostResultsGraceOffset(HyperlogueType hyperlogueType, uint48 _defaultPostResultsGraceOffset)
        public
        onlyRole(MAINTAINER_ROLE)
    {
        Storage storage store = getStorage();

        if (hyperlogueType == HyperlogueType.Funded) {
            store.fundedHyperlogueConfig.DEFAULT_POST_RESULTS_GRACE_OFFSET = _defaultPostResultsGraceOffset;
            emit DefaultPostResultsGraceOffsetChanged(HyperlogueType.Funded, _defaultPostResultsGraceOffset);
        } else if (hyperlogueType == HyperlogueType.Unfunded) {
            store.unfundedHyperlogueConfig.DEFAULT_POST_RESULTS_GRACE_OFFSET = _defaultPostResultsGraceOffset;
            emit DefaultPostResultsGraceOffsetChanged(HyperlogueType.Unfunded, _defaultPostResultsGraceOffset);
        } else if (hyperlogueType == HyperlogueType.TokenExchange) {
            store.tokenExchangeHyperlogueConfig.DEFAULT_POST_RESULTS_GRACE_OFFSET = _defaultPostResultsGraceOffset;
            emit DefaultPostResultsGraceOffsetChanged(HyperlogueType.TokenExchange, _defaultPostResultsGraceOffset);
        }
    }

    function setMaxPostResultsGraceOffset(HyperlogueType hyperlogueType, uint48 _maxPostResultsGraceOffset)
        public
        onlyRole(MAINTAINER_ROLE)
    {
        Storage storage store = getStorage();

        if (hyperlogueType == HyperlogueType.Funded) {
            store.fundedHyperlogueConfig.MAX_POST_RESULTS_GRACE_OFFSET = _maxPostResultsGraceOffset;
            emit MaxPostResultsGraceOffsetChanged(HyperlogueType.Funded, _maxPostResultsGraceOffset);
        } else if (hyperlogueType == HyperlogueType.Unfunded) {
            store.unfundedHyperlogueConfig.MAX_POST_RESULTS_GRACE_OFFSET = _maxPostResultsGraceOffset;
            emit MaxPostResultsGraceOffsetChanged(HyperlogueType.Unfunded, _maxPostResultsGraceOffset);
        } else if (hyperlogueType == HyperlogueType.TokenExchange) {
            store.tokenExchangeHyperlogueConfig.MAX_POST_RESULTS_GRACE_OFFSET = _maxPostResultsGraceOffset;
            emit MaxPostResultsGraceOffsetChanged(HyperlogueType.TokenExchange, _maxPostResultsGraceOffset);
        }
    }

    function setMinimumMaxParticipants(HyperlogueType hyperlogueType, uint32 _minimumMaxParticipants)
        public
        onlyRole(MAINTAINER_ROLE)
    {
        Storage storage store = getStorage();

        if (hyperlogueType == HyperlogueType.Funded) {
            store.fundedHyperlogueConfig.minimumMaxParticipants = _minimumMaxParticipants;
            emit MinimumMaxParticipantsChanged(HyperlogueType.Funded, _minimumMaxParticipants);
        } else if (hyperlogueType == HyperlogueType.Unfunded) {
            store.unfundedHyperlogueConfig.minimumMaxParticipants = _minimumMaxParticipants;
            emit MinimumMaxParticipantsChanged(HyperlogueType.Unfunded, _minimumMaxParticipants);
        } else if (hyperlogueType == HyperlogueType.TokenExchange) {
            store.tokenExchangeHyperlogueConfig.minimumMaxParticipants = _minimumMaxParticipants;
            emit MinimumMaxParticipantsChanged(HyperlogueType.TokenExchange, _minimumMaxParticipants);
        }
    }

    function setMaxRewardClaimOffsetForTokenExchangeHyperlogues(uint48 _maxRewardClaimOffset)
        public
        onlyRole(MAINTAINER_ROLE)
    {
        getStorage().tokenExchangeHyperlogueConfig.MAX_REWARD_CLAIM_OFFSET = _maxRewardClaimOffset;
        emit MaxRewardClaimOffsetChanged(_maxRewardClaimOffset);
    }

    function claimEth() public onlyRole(MAINTAINER_ROLE) {
        Storage storage store = getStorage();
        (bool success,) = payable(store.treasury).call{value: address(this).balance}("");
        if (!success) {
            _revert(EthTransferFailed.selector);
        }
    }

    //-----------------------------------------------------------------------------------
    // View functions
    //-----------------------------------------------------------------------------------

    /// @notice Gets the Hyperlogue
    function getHyperlogue(string calldata id) public view returns (Hyperlogue memory) {
        return getStorage().hyperlogues[id];
    }

    /// @notice Gets the payout root of a Hyperlogue
    function getHyperlogueRoot(string calldata id) public view returns (bytes32) {
        return getStorage().hyperloguePayoutRoots[id];
    }

    /// @notice Gets the claimed sum of a Hyperlogue
    function getHyperloguePayoutSum(string calldata id) public view returns (uint256) {
        return getStorage().hyperlogueClaimedSum[id];
    }

    /// @notice Gets the signer of the contract
    function getSigner() public view returns (address) {
        return getStorage().signer;
    }

    function getTreasury() public view returns (address) {
        return getStorage().treasury;
    }

    function getResultPostRelayer() public view returns (address) {
        return getStorage().resultPostRelayer;
    }

    function getContributionFeePercentage() public view returns (uint32 fundedFee, uint32 tokenExchangeFee) {
        Storage storage store = getStorage();
        fundedFee = store.fundedHyperlogueConfig.contributionFeePercentage;
        tokenExchangeFee = store.tokenExchangeHyperlogueConfig.contributionFeePercentage;
    }

    function getHyperlogueAmountPaid(string calldata id, address participant) public view returns (uint256) {
        return getStorage().amountSent[id][participant];
    }

    function getInitiatorPlatformFee()
        public
        view
        returns (uint96 fundedFee, uint96 unfundedFee, uint96 tokenExchangeFee)
    {
        Storage storage store = getStorage();
        fundedFee = store.fundedHyperlogueConfig.initiatorPlatformFee;
        unfundedFee = store.unfundedHyperlogueConfig.initiatorPlatformFee;
        tokenExchangeFee = store.tokenExchangeHyperlogueConfig.initiatorPlatformFee;
    }

    function getParticipantPlatformFee() public view returns (uint96 fundedFee, uint96 tokenExchangeFee) {
        Storage storage store = getStorage();
        fundedFee = store.fundedHyperlogueConfig.participantPlatformFee;
        tokenExchangeFee = store.tokenExchangeHyperlogueConfig.participantPlatformFee;
    }

    function getInitiatorPeripheryPlatformFee()
        public
        view
        returns (uint96 fundedFee, uint96 unfundedFee, uint96 tokenExchangeFee)
    {
        Storage storage store = getStorage();
        fundedFee = store.fundedHyperlogueConfig.initiatorPeripheryPlatformFee;
        unfundedFee = store.unfundedHyperlogueConfig.initiatorPeripheryPlatformFee;
        tokenExchangeFee = store.tokenExchangeHyperlogueConfig.initiatorPeripheryPlatformFee;
    }

    function getMinOffsetForSubmissionStart()
        public
        view
        returns (uint32 fundedOffset, uint32 unfundedOffset, uint32 tokenExchangeOffset)
    {
        Storage storage store = getStorage();
        fundedOffset = store.fundedHyperlogueConfig.minOffsetForSubmissionStart;
        unfundedOffset = store.unfundedHyperlogueConfig.minOffsetForSubmissionStart;
        tokenExchangeOffset = store.tokenExchangeHyperlogueConfig.minOffsetForSubmissionStart;
    }

    function getAgencyFeePercentageThresholdForFundedHyperlogues() public view returns (uint256) {
        return getStorage().fundedHyperlogueConfig.AGENCY_FEE_PERCENTAGE_THRESHOLD;
    }

    function getFreeParticipantsForUnfundedHyperlogues() public view returns (uint32) {
        return getStorage().unfundedHyperlogueConfig.freeParticipantCount;
    }

    function getPerParticipantFeeForUnfundedHyperlogues() public view returns (uint96) {
        return getStorage().unfundedHyperlogueConfig.perExtraParticipantFee;
    }

    function getMinimumMaxParticipants()
        public
        view
        returns (uint32 fundedMin, uint32 unfundedMin, uint32 tokenExchangeMin)
    {
        Storage storage store = getStorage();
        fundedMin = store.fundedHyperlogueConfig.minimumMaxParticipants;
        unfundedMin = store.unfundedHyperlogueConfig.minimumMaxParticipants;
        tokenExchangeMin = store.tokenExchangeHyperlogueConfig.minimumMaxParticipants;
    }

    function getParticipants(string calldata id) public view returns (address[] memory) {
        return getStorage().participants[id].values();
    }

    function isHyperlogueRejected(string calldata id) public view returns (bool) {
        return getStorage().rejected[id];
    }

    function getDefaultPostResultsGraceOffset()
        public
        view
        returns (uint48 fundedOffset, uint48 unfundedOffset, uint48 tokenExchangeOffset)
    {
        Storage storage store = getStorage();
        fundedOffset = store.fundedHyperlogueConfig.DEFAULT_POST_RESULTS_GRACE_OFFSET;
        unfundedOffset = store.unfundedHyperlogueConfig.DEFAULT_POST_RESULTS_GRACE_OFFSET;
        tokenExchangeOffset = store.tokenExchangeHyperlogueConfig.DEFAULT_POST_RESULTS_GRACE_OFFSET;
    }

    function getMaxPostResultsGraceOffset()
        public
        view
        returns (uint48 fundedOffset, uint48 unfundedOffset, uint48 tokenExchangeOffset)
    {
        Storage storage store = getStorage();
        fundedOffset = store.fundedHyperlogueConfig.MAX_POST_RESULTS_GRACE_OFFSET;
        unfundedOffset = store.unfundedHyperlogueConfig.MAX_POST_RESULTS_GRACE_OFFSET;
        tokenExchangeOffset = store.tokenExchangeHyperlogueConfig.MAX_POST_RESULTS_GRACE_OFFSET;
    }

    function getMaxContributionFeePercentage() public view returns (uint256 fundedMax, uint256 tokenExchangeMax) {
        Storage storage store = getStorage();
        fundedMax = store.fundedHyperlogueConfig.MAX_CONTRIBUTION_FEE_PERCENTAGE;
        tokenExchangeMax = store.tokenExchangeHyperlogueConfig.MAX_CONTRIBUTION_FEE_PERCENTAGE;
    }

    function getMaxRewardClaimOffsetForTokenExchangeHyperlogues() public view returns (uint48) {
        return getStorage().tokenExchangeHyperlogueConfig.MAX_REWARD_CLAIM_OFFSET;
    }

    //-----------------------------------------------------------------------------------
    // Internal functions
    //-----------------------------------------------------------------------------------

    /// @dev Returns the storage struct
    function getStorage() internal pure returns (Storage storage store) {
        bytes32 slot = STORAGE_SLOT;
        assembly {
            store.slot := slot
        }
    }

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

    //-----------------------------------------------------------------------------------
    // EIP712
    //-----------------------------------------------------------------------------------
    function getCreateHyperlogueDigest(string calldata id, Hyperlogue memory hyperlogue, uint256 deadline)
        public
        view
        returns (bytes32)
    {
        return _hashTypedDataV4(
            keccak256(
                abi.encode(
                    keccak256("CreateHyperlogue(string id,Hyperlogue hyperlogue,uint256 deadline)"),
                    keccak256(bytes(id)),
                    hyperlogue,
                    deadline
                )
            )
        );
    }

    function getJoinHyperlogueDigest(string calldata id, address user, uint256 deadline)
        public
        view
        returns (bytes32)
    {
        return _hashTypedDataV4(
            keccak256(
                abi.encode(
                    keccak256("JoinHyperlogue(string id,address user,uint256 deadline)"),
                    keccak256(bytes(id)),
                    user,
                    deadline
                )
            )
        );
    }

    function getMerkleRootDigest(string calldata id, bytes32 merkleRoot) public view returns (bytes32) {
        return _hashTypedDataV4(
            keccak256(
                abi.encode(keccak256("MerkleRoot(string id,bytes32 merkleRoot)"), keccak256(bytes(id)), merkleRoot)
            )
        );
    }

    //-----------------------------------------------------------------------------------
    // UUPS
    //-----------------------------------------------------------------------------------

    function _authorizeUpgrade(address newImplementation) internal override onlyRole(UPGRADER_ROLE) {}
}
