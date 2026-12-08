// SPDX-License-Identifier: AGPL-3.0-only
pragma solidity 0.8.26;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Permit.sol";
import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";
import "@openzeppelin/contracts/access/Ownable2Step.sol";

contract BetaToken is ERC20, ERC20Permit, AccessControl, Pausable, Ownable2Step {
    bytes32 public constant MINTER_ROLE = keccak256("MINTER_ROLE");

    uint256 public immutable i_maxSupply;
    bool public permanentlyPaused = false;

    error InitialSupplyExceedsMaxSupply();
    error ExceedsMaxSupply();
    error AlreadyPermanentlyPaused();
    error PermanentlyPaused();

    event PermanentlyPausedEvent();

    constructor(string memory name, string memory symbol, uint256 _maxSupply, address initialOwner)
        ERC20(name, symbol)
        ERC20Permit(name)
        Ownable(initialOwner)
    {
        i_maxSupply = _maxSupply;

        _grantRole(DEFAULT_ADMIN_ROLE, initialOwner);
        _grantRole(MINTER_ROLE, initialOwner);
    }

    function mint(address to, uint256 amount) external onlyRole(MINTER_ROLE) {
        if (totalSupply() + amount > i_maxSupply) {
            revert ExceedsMaxSupply();
        }
        _mint(to, amount);
    }

    function permanentPause() external onlyOwner {
        if (permanentlyPaused) {
            revert AlreadyPermanentlyPaused();
        }

        _pause();
        permanentlyPaused = true;

        emit PermanentlyPausedEvent();
    }

    function pause() external onlyOwner {
        if (permanentlyPaused) {
            revert PermanentlyPaused();
        }
        _pause();
    }

    function unpause() external onlyOwner {
        if (permanentlyPaused) {
            revert PermanentlyPaused();
        }
        _unpause();
    }

    function _update(address from, address to, uint256 amount) internal override(ERC20) {
        _requireNotPaused();
        super._update(from, to, amount);
    }
}
