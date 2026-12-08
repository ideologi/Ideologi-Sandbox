# Contracts

This is the Hyperlogue contract the sandbox runs on Base Sepolia. It's an upgradeable (UUPS) contract with its logic split into libraries for each hyperlogue type: funded (crowdfund), unfunded (free) and token exchange.

Prizes and entries are ERC-20 only. In the sandbox that means testnet USDC, which you can get from https://faucet.circle.com. Platform fees and gas are still paid in ETH.

## Setup

You'll need [Foundry](https://getfoundry.sh) 1.10.1, Node 22, and pnpm 8 for the helper scripts. The libraries are git submodules, so clone with them:

```bash
git clone --recurse-submodules <repo url>
# or, in a clone you already have
git submodule update --init --recursive
```

Then install the helper packages:

```bash
cd contracts
pnpm install --frozen-lockfile
```

The Merkle tests call the scripts in `ffi/` through `npx ts-node`, so they need these packages installed. On Windows, run everything from WSL with Node installed inside WSL.

## Build and test

```bash
forge build --sizes
forge test
```

`HyperlogueCreator` is close to the 24 KB contract size limit, so check `--sizes` after any change to it.

## Deploying

`script/DeploySandbox.s.sol` deploys the libraries, the implementation and the proxy, sets the fees and limits, and then reads every value back to check it. It reads these addresses from the environment:

- `SANDBOX_OWNER` gets the admin roles, receives the fees as treasury, and sends the setup transactions
- `SANDBOX_SIGNER` signs hyperlogue creation and compliance requests
- `SANDBOX_UPGRADER` is the only address allowed to upgrade the contract
- `SANDBOX_PAYOUT_ROOT` is allowed to post results

Run it without `--broadcast` first to simulate. Never commit private keys or a `.env` file.
