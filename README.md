<p align="center">
  <img src="web/public/ideologi-logo_hero.png" alt="Ideologi" width="200">
</p>

# Ideologi Sandbox

The open sandbox for [Ideologi](https://www.ideologi.org), a breakthrough in mass collaboration.

Ideologi runs hyperlogues. A hyperlogue, short for hyper-tangential (group) dialogue, is a new and elegant solution to the challenge of conducting mass collaboration. It takes the natural tendency of large group conversation to fragment into smaller tangents of dialogue and turns that into a part of the process.

This repo is a copy of our app that runs on testnet (Base Sepolia), so anyone can run it on their own machine and help us build.

## Why Ideologi

- **Economizes attention.** Attention is the most precious resource of any collaboration. Comparative sampling reduces the effort initiators and participants need to connect, communicate, deliberate, and reach consensus on any subject.
- **Removes the usual limits.** No maximum number of participants, no maximum number of submissions, and no dependence on attention spans.
- **Provides validation.** It's a benefit often neglected in social networks. Every insight is scored by fellow participants and can get anonymous feedback.
- **Rewards merit.** In a logically fair manner. There's never a single winner. Payouts form a bell curve across the whole group of participants.
- **A marketplace of ideas.** A hyperlogue can be used for price discovery on each insight in a set, regardless of the number or content involved.

## How a hyperlogue works

1. **Post a question.** The initiator posts the question, the deadlines, and any reward, like "How will humanity reach the stars?" In the sandbox, the contract holds the prize and a moderator approves the hyperlogue before it opens.
2. **Submit insights.** Participants join and submit their insights.
3. **Evaluate in pairs.** A sorting algorithm called CHASM creates unique pairs of anonymous insights and sends them randomly to other participants. For each pair, the evaluator gets 100 mindshares to split between the two insights as they see fit (50/50, 65/35, 90/10, and so on) and can add anonymous feedback. Participants don't choose which insights they evaluate, or how many.
4. **Rank.** The paired evaluation repeats until the system can create a relational ranking matrix, called an ideogram, for every insight. That completes the hyperlogue.
5. **Pay out.** Each participant's payout is the mindshares their insight received versus the total mindshares given out, applied to the amount crowdfunded by the initiator and participants. In the sandbox, results are posted on chain and participants claim their share. If a hyperlogue is rejected or can't run, the funds are refunded.

## What's in here

| Folder | What it is |
|---|---|
| `web/` | The app. Next.js, TypeScript, Tailwind, Drizzle with Postgres, Redis, Privy for login and smart wallets, and viem/wagmi for the chain side. |
| `cron/` | The small service that runs our scheduled jobs and sends email. |
| `contracts/` | The Hyperlogue smart contract, built and tested with Foundry. See [contracts/README.md](contracts/README.md). |

The sandbox has its own contract, wallets, and database. Nothing in it touches the live Ideologi app. Prizes are ERC-20 only, paid in testnet USDC from the [Circle faucet](https://faucet.circle.com). Gas and platform fees are testnet ETH.

## Getting started

You'll need Node 22.13 or newer, pnpm 11.5.0, and Docker running. The dev script is bash, so on Windows use Git Bash or WSL, and run the installs from the same one.

```bash
git clone --recurse-submodules https://github.com/ideologi/Ideologi-Sandbox.git
cd Ideologi-Sandbox/cron
pnpm install
cd ../web
pnpm install
pnpm dev:local
```

`pnpm dev:local` starts Postgres and Redis in Docker, runs the migrations, and starts the app on http://localhost:3000 and cron on http://localhost:3001. The first run creates `web/.env.local` from `web/.env.example` for you.

### Set up login

To log in you need your own Privy app. They're free at https://dashboard.privy.io.

1. Add `http://localhost:3000` as an allowed origin.
2. Turn on smart wallets and set up Base Sepolia. Without this, sign-up stays stuck on "Setting up your account".
3. Put the app ID, verification key, and app secret in `web/.env.local`.

Every other value in that file has a note next to it.

### Your first run

1. Sign up in the app.
2. Make yourself an admin. Use the `privy_id` from the first query, including the `did:privy:` part:

   ```bash
   docker exec -it ideologi-sandbox-postgres psql -U ideologi -d ideologi -c "SELECT privy_id, role FROM users;"
   docker exec -it ideologi-sandbox-postgres psql -U ideologi -d ideologi -c "UPDATE users SET role = 'admin' WHERE privy_id = '<your privy_id>';"
   ```

3. Add testnet USDC as a prize token:

   ```bash
   docker exec -it ideologi-sandbox-postgres psql -U ideologi -d ideologi -c "INSERT INTO supported_tokens (name, symbol, decimals, address, creation_allowed, active) VALUES ('USD Coin', 'USDC', 6, '0x036CbD53842c5426634e7929541eC2318f3dCF7e', true, true) ON CONFLICT (address) DO NOTHING;"
   ```

4. Log out and back in to pick up the admin role.

### The contract

The shared sandbox contract is [`0xb0C0cD4984cA2AE7464625CccAc41dd6dCeBA15f`](https://sepolia.basescan.org/address/0xb0C0cD4984cA2AE7464625CccAc41dd6dCeBA15f) on Base Sepolia. Creating and joining hyperlogues on it needs a signature from our signer key, which we don't hand out. To test those flows locally, deploy your own copy with [contracts/README.md](contracts/README.md), then set `NEXT_PUBLIC_HYPERLOGUE_CONTRACT_ADDRESS` and `SIGNER_PRIVATE_KEY` in `web/.env.local` to your contract and signer.

## Want to help?

Check the issues, then read [CONTRIBUTING.md](CONTRIBUTING.md) before you open a PR. To report a security problem, follow the security section there instead of opening an issue.

## License

AGPL-3.0. See [LICENSE](LICENSE).
