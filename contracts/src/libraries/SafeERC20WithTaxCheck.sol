// SPDX-License-Identifier: AGPL-3.0-only
pragma solidity 0.8.26;

import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";

library SafeERC20WithTaxCheck {
    error SafeERC20WithTaxCheck_MinimumAmountNotMet();

    function safeTransferFrom(address token, address from, address to, uint256 amount, uint256 minimumAmount)
        internal
        returns (uint256 amountTransferred)
    {
        uint256 balanceBefore = IERC20(token).balanceOf(to);
        SafeERC20.safeTransferFrom(IERC20(token), from, to, amount);
        uint256 balanceAfter = IERC20(token).balanceOf(to);
        amountTransferred = balanceAfter - balanceBefore;
        if (amountTransferred < minimumAmount) {
            revert SafeERC20WithTaxCheck_MinimumAmountNotMet();
        }
    }
}
