// SPDX-License-Identifier: AGPL-3.0-only
pragma solidity 0.8.26;

import "forge-std/Test.sol";
import "../src/BetaToken.sol";

contract BetaTokenTest is Test {
    BetaToken public token;
    address public owner;
    address public user1;
    address public user2;
    address public minter;

    uint256 public constant MAX_SUPPLY = 1_000_000 * 10 ** 18; // 1 million tokens with 18 decimals

    function setUp() public {
        owner = address(this);
        user1 = makeAddr("user1");
        user2 = makeAddr("user2");
        minter = makeAddr("minter");

        // Deploy the token
        token = new BetaToken("Beta Token", "BETA", MAX_SUPPLY, owner);

        // Grant minter role to minter address
        token.grantRole(token.MINTER_ROLE(), minter);

        // Fund users with ETH for gas
        vm.deal(user1, 10 ether);
        vm.deal(user2, 10 ether);
        vm.deal(minter, 10 ether);
    }

    function testInitialState() public {
        assertEq(token.name(), "Beta Token");
        assertEq(token.symbol(), "BETA");
        assertEq(token.i_maxSupply(), MAX_SUPPLY);
        assertEq(token.totalSupply(), 0);
        assertEq(token.owner(), owner);
        assertTrue(token.hasRole(token.DEFAULT_ADMIN_ROLE(), owner));
        assertTrue(token.hasRole(token.MINTER_ROLE(), owner));
        assertTrue(token.hasRole(token.MINTER_ROLE(), minter));
        assertFalse(token.paused());
        assertFalse(token.permanentlyPaused());
    }

    function testMint() public {
        uint256 amount = 1000 * 10 ** 18;

        vm.prank(minter);
        token.mint(user1, amount);

        assertEq(token.balanceOf(user1), amount);
        assertEq(token.totalSupply(), amount);
    }

    function testMintExceedsMaxSupply() public {
        uint256 amount = MAX_SUPPLY + 1;

        vm.prank(minter);
        vm.expectRevert(BetaToken.ExceedsMaxSupply.selector);
        token.mint(user1, amount);
    }

    function testMintRequiresMinterRole() public {
        uint256 amount = 1000 * 10 ** 18;

        vm.prank(user1);
        vm.expectRevert();
        token.mint(user1, amount);
    }

    function testTransfer() public {
        uint256 amount = 1000 * 10 ** 18;

        vm.prank(minter);
        token.mint(user1, amount);

        vm.prank(user1);
        token.transfer(user2, 500 * 10 ** 18);

        assertEq(token.balanceOf(user1), 500 * 10 ** 18);
        assertEq(token.balanceOf(user2), 500 * 10 ** 18);
    }

    function testPause() public {
        // Mint some tokens first
        vm.prank(minter);
        token.mint(user1, 1000 * 10 ** 18);

        // Pause the contract
        token.pause();
        assertTrue(token.paused());

        // Try to transfer while paused
        vm.prank(user1);
        vm.expectRevert();
        token.transfer(user2, 100 * 10 ** 18);

        // Unpause and verify transfer works
        token.unpause();
        assertFalse(token.paused());

        vm.prank(user1);
        token.transfer(user2, 100 * 10 ** 18);
        assertEq(token.balanceOf(user2), 100 * 10 ** 18);
    }

    function testPauseRequiresOwner() public {
        vm.prank(user1);
        vm.expectRevert();
        token.pause();
    }

    function testUnpauseRequiresOwner() public {
        token.pause();

        vm.prank(user1);
        vm.expectRevert();
        token.unpause();
    }

    function testPermanentPause() public {
        // Mint some tokens first
        vm.prank(minter);
        token.mint(user1, 1000 * 10 ** 18);

        // Permanently pause the contract
        token.permanentPause();
        assertTrue(token.paused());
        assertTrue(token.permanentlyPaused());

        // Try to transfer while permanently paused
        vm.prank(user1);
        vm.expectRevert();
        token.transfer(user2, 100 * 10 ** 18);

        // Try to unpause
        vm.expectRevert(BetaToken.PermanentlyPaused.selector);
        token.unpause();
    }

    function testPermanentPauseRequiresOwner() public {
        vm.prank(user1);
        vm.expectRevert();
        token.permanentPause();
    }

    function testCannotPermanentPauseTwice() public {
        token.permanentPause();

        vm.expectRevert(BetaToken.AlreadyPermanentlyPaused.selector);
        token.permanentPause();
    }

    function testCannotPauseWhenPermanentlyPaused() public {
        token.permanentPause();

        vm.expectRevert(BetaToken.PermanentlyPaused.selector);
        token.pause();
    }

    function testPermit() public {
        uint256 privateKey = 0xA11CE;
        address user = vm.addr(privateKey);

        // Mint tokens to the user
        vm.prank(minter);
        token.mint(user, 1000 * 10 ** 18);

        // Create permit data
        uint256 value = 100 * 10 ** 18;
        uint256 deadline = block.timestamp + 1 hours;
        uint256 nonce = token.nonces(user);

        bytes32 permitHash = keccak256(
            abi.encodePacked(
                "\x19\x01",
                token.DOMAIN_SEPARATOR(),
                keccak256(
                    abi.encode(
                        keccak256("Permit(address owner,address spender,uint256 value,uint256 nonce,uint256 deadline)"),
                        user,
                        user2,
                        value,
                        nonce,
                        deadline
                    )
                )
            )
        );

        (uint8 v, bytes32 r, bytes32 s) = vm.sign(privateKey, permitHash);

        // Execute permit
        token.permit(user, user2, value, deadline, v, r, s);

        // Check allowance was set
        assertEq(token.allowance(user, user2), value);

        // Use the allowance
        vm.prank(user2);
        token.transferFrom(user, user2, value);

        assertEq(token.balanceOf(user2), value);
        assertEq(token.balanceOf(user), 1000 * 10 ** 18 - value);
    }
}
