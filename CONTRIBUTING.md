# Contributing to Ideologi Sandbox

Here's how we work.

## Report an issue

Use GitHub issues to report a bug or suggest an improvement. Search the existing issues first. For a bug, include what you expected, what happened, the steps to reproduce it, your browser and operating system, and a screenshot if it helps. Leave out keys, `.env` values, and personal details.

To report a security problem, see [Found a security issue?](#found-a-security-issue) instead.

## Pick something up

Everything we want help with is in the issues. Comment on one before you start so we can assign it to you and nobody doubles up. If you have any cool ideas or features you may want to add please connect with us via Discord.

## Propose a change

For a larger change, open an issue to talk it through first. Keep a pull request to one change, say what problem it solves, and say how you tested it.

Fork the repo, clone your fork, and branch off `main`. Name your branch `type/what-it-does`, like `fix/evaluation-deadline-timezone`. The types are `feat`, `fix`, `chore`, `docs`, `refactor`, and `test`.

Keep commit messages short but clear. If you end up changing two unrelated things, split them into two commits.

### Before you open it

- In `web/`, run `pnpm lint` and `pnpm typecheck`. CI runs the same checks.
- If you changed `contracts/`, run `forge build --sizes` and `forge test`. CI runs these too. On Windows, run them from WSL.
- If you touched the database, generate the migration with `pnpm db:generate` and include it.
- If you add a dependency, say in the PR why we need it.

When you're done, open a PR against `main`.

## What we look for in a PR

Tell us what you changed and how you tested it. If it's a UI change, add a screenshot. If you touched the database, include the migration and use comments within your code to help us review.

## Please don't

- Commit `.env`, `.env.local`, or anything with a real key in it. Run `git diff --staged` before you commit.
- Use a wallet or key that holds real funds. TESTNET only.
- Add a new dependency without explaining in the PR why we need it.

## Found a security issue?

Don't open an issue or a PR for it. That includes anything around login, sessions, the cron secret, keys, signing, or payouts. Email us at contact@ideologi.org with what you found and how to reproduce it, and give us a chance to reply before you share it anywhere.
