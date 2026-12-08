// SPDX-License-Identifier: AGPL-3.0-only
pragma solidity 0.8.26;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract TestToken is ERC20, Ownable {
    constructor(string memory name, string memory symbol, uint256 initialSupply)
        ERC20(name, symbol)
        Ownable(msg.sender)
    {
        // Mint the initial supply to the deployer (contract owner)
        _mint(msg.sender, initialSupply);
    }

    // Mint function only accessible by the owner
    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }
}
