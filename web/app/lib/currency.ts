import { isAddress, zeroAddress, type Address } from "viem";
import type { SupportedToken } from "@/db/schema";

/** On-chain HyperlogueType enum values */
export const OnchainHyperlogueType = {
  FUNDED: 0,
  UNFUNDED: 1,
  TOKEN_EXCHANGE: 2,
} as const;

export type ResolvedCurrency = {
  address: Address;
  symbol: string;
  decimals: number;
  token: SupportedToken;
};

export class CurrencyResolutionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CurrencyResolutionError";
  }
}

export function isEmptyTokenAddress(address: string | null | undefined): boolean {
  return typeof address === "string" && address.toLowerCase() === zeroAddress;
}

/** Validation message for a supported_tokens address, or null when valid */
export function getTokenAddressError(address: string): string | null {
  if (!isAddress(address)) {
    return "Contract address must be a valid address";
  }
  if (isEmptyTokenAddress(address)) {
    return "Contract address cannot be the empty address";
  }
  return null;
}

/** Prize plus the contribution fee the contract adds on top, in base units */
export function calculateFundedPrizeTotal(payoutAmount: bigint, contributionFeeBasisPoints: bigint): bigint {
  if (payoutAmount === 0n) {
    return 0n;
  }
  return payoutAmount + (payoutAmount * contributionFeeBasisPoints) / 10000n;
}

/**
 * Resolves a token address to the ERC20 currency a hyperlogue uses. Only a
 * real, non-empty address that matches a row in `tokens` resolves; anything
 * else throws.
 */
export function resolveCurrency(
  address: string | null | undefined,
  tokens: SupportedToken[],
): ResolvedCurrency {
  if (typeof address !== "string" || !isAddress(address) || isEmptyTokenAddress(address)) {
    throw new CurrencyResolutionError("Token address is not a valid address.");
  }

  const target = address.toLowerCase();
  const token = tokens.find((candidate) => candidate.address.toLowerCase() === target);
  if (!token) {
    throw new CurrencyResolutionError("Token is not a supported currency.");
  }
  return {
    address: address as Address,
    symbol: token.symbol,
    decimals: token.decimals,
    token,
  };
}
