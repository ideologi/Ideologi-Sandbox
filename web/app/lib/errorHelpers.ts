/**
 * Utility functions for parsing and formatting transaction errors
 */

export interface ParsedError {
  message: string;
  isInsufficientFunds: boolean;
  isGasRelated: boolean;
  /** ERC-4337 validation code, when the bundler returned one. */
  code?: string;
  originalError?: string;
}

/**
 * ERC-4337 validation failures. The code identifies which party failed, so
 * each one gets its own message: blaming the user's balance for a paymaster
 * or configuration failure sends people to buy funds they already have.
 */
const ACCOUNT_PREFUND = /\bAA21\b|did ?n'?o?t pay prefund/i;
const ACCOUNT_ALREADY_DEPLOYED = /\bAA10\b/i;
const SIGNATURE_REJECTED = /\bAA2[34]\b/i;
const NONCE_REJECTED = /\bAA25\b/i;
const PAYMASTER_REJECTED = /\bAA3[0-9]\b/i;
const AA_CODE = /\b(AA\d{2})\b/i;

/** Native-currency shortfalls, as worded by RPC nodes and bundlers. */
const NATIVE_INSUFFICIENT =
  /insufficient funds for (?:gas|transfer|intrinsic)|insufficient (?:eth|balance for)|not enough eth/i;

/** ERC-20 failures. These say "balance" too, but adding ETH will not help. */
const TOKEN_BALANCE = /transfer amount exceeds balance|burn amount exceeds balance/i;
const TOKEN_ALLOWANCE = /insufficient allowance|exceeds allowance|transfer amount exceeds allowance/i;

const GAS_ESTIMATION_FAILED =
  /gas.*estimation.*failed|cannot.*estimate.*gas|out of gas|gas limit too low/i;

const EXECUTION_REVERTED = /execution reverted|transaction.*reverted|call.*reverted/i;

const USER_REJECTED = /user rejected|user denied|rejected the request/i;

const NETWORK_FAILURE =
  /network error|connection (?:error|refused|reset)|failed to fetch|timeout|timed out|fetch failed/i;

/** Pulls a Solidity revert string out of a viem error when one is present. */
function extractRevertReason(errorString: string): string | undefined {
  const match = errorString.match(
    /reverted(?: during simulation)? with (?:the following )?reason:?\s*\n?\s*([^\n"]+)/i,
  );
  const reason = match?.[1]?.trim();

  if (!reason || AA_CODE.test(reason)) {
    return undefined;
  }

  return reason;
}

function withCode(message: string, code?: string): string {
  return code ? `${message} (${code.toUpperCase()})` : message;
}

/**
 * Parses complex transaction errors and returns user-friendly messages
 */
export function parseTransactionError(error: any): ParsedError {
  const errorString = error?.message || error?.toString() || "";
  const originalError = errorString;
  const code = errorString.match(AA_CODE)?.[1]?.toUpperCase();

  if (PAYMASTER_REJECTED.test(errorString)) {
    return {
      message: withCode(
        "Gas sponsorship was rejected, so this transaction could not be submitted. This is a platform configuration issue rather than a problem with your wallet. Please report this code to support.",
        code,
      ),
      isInsufficientFunds: false,
      isGasRelated: true,
      code,
      originalError,
    };
  }

  if (ACCOUNT_PREFUND.test(errorString)) {
    return {
      message: withCode(
        "Your wallet does not hold enough ETH to pay the network fee for this transaction. Please add ETH and try again, and report this code to support if your balance looks sufficient.",
        code ?? "AA21",
      ),
      isInsufficientFunds: true,
      isGasRelated: true,
      code: code ?? "AA21",
      originalError,
    };
  }

  if (ACCOUNT_ALREADY_DEPLOYED.test(errorString) || NONCE_REJECTED.test(errorString)) {
    return {
      message: withCode(
        "Your wallet rejected this transaction because it was already in progress or arrived out of order. Please wait a moment and try again.",
        code,
      ),
      isInsufficientFunds: false,
      isGasRelated: false,
      code,
      originalError,
    };
  }

  if (SIGNATURE_REJECTED.test(errorString)) {
    return {
      message: withCode(
        "Your wallet could not authorise this transaction. Please sign out, sign back in and try again.",
        code,
      ),
      isInsufficientFunds: false,
      isGasRelated: false,
      code,
      originalError,
    };
  }

  if (TOKEN_ALLOWANCE.test(errorString)) {
    return {
      message:
        "This transaction was not approved to spend the required token amount. Please try again and approve the token when prompted.",
      isInsufficientFunds: false,
      isGasRelated: false,
      originalError,
    };
  }

  if (TOKEN_BALANCE.test(errorString)) {
    return {
      message:
        "Your token balance is too low for this transaction. Check the token and amount you selected, since this is separate from the ETH used for network fees.",
      isInsufficientFunds: true,
      isGasRelated: false,
      originalError,
    };
  }

  if (NATIVE_INSUFFICIENT.test(errorString)) {
    return {
      message:
        "Your wallet does not hold enough ETH to cover the network fee and platform fee. Please add ETH and try again.",
      isInsufficientFunds: true,
      isGasRelated: true,
      originalError,
    };
  }

  if (USER_REJECTED.test(errorString)) {
    return {
      message: "Transaction was cancelled.",
      isInsufficientFunds: false,
      isGasRelated: false,
      originalError,
    };
  }

  if (NETWORK_FAILURE.test(errorString)) {
    return {
      message:
        "The network could not be reached. Please check your connection and try again.",
      isInsufficientFunds: false,
      isGasRelated: false,
      originalError,
    };
  }

  if (GAS_ESTIMATION_FAILED.test(errorString)) {
    return {
      message:
        "The network fee for this transaction could not be estimated, so it was not submitted. Please try again, and report this if it keeps happening.",
      isInsufficientFunds: false,
      isGasRelated: true,
      originalError,
    };
  }

  const revertReason = extractRevertReason(errorString);

  if (revertReason) {
    return {
      message: `The contract rejected this transaction: ${revertReason}`,
      isInsufficientFunds: false,
      isGasRelated: false,
      originalError,
    };
  }

  if (EXECUTION_REVERTED.test(errorString) || code) {
    return {
      message: withCode(
        "The transaction was rejected on chain. Please check the details and try again, and report this if it keeps happening.",
        code,
      ),
      isInsufficientFunds: false,
      isGasRelated: false,
      code,
      originalError,
    };
  }

  return {
    message: errorString || "An unknown error occurred during the transaction.",
    isInsufficientFunds: false,
    isGasRelated: false,
    originalError,
  };
}

/**
 * Gets a user-friendly error message for transaction failures
 */
export function getTransactionErrorMessage(error: any): string {
  const parsed = parseTransactionError(error);
  return parsed.message;
}

/**
 * Checks whether a transaction failed because the wallet could not pay
 */
export function isInsufficientGasError(error: any): boolean {
  const parsed = parseTransactionError(error);
  return parsed.isInsufficientFunds || parsed.isGasRelated;
}

export const INSUFFICIENT_ETH_ERROR = {
  title: "Transaction failed",
  description:
    "Insufficient ETH balance to cover gas fees. Please add more ETH to your wallet and try again.",
} as const;

function isNativeShortfall(error: unknown): boolean {
  const parsed = parseTransactionError(error);
  return parsed.isInsufficientFunds && parsed.isGasRelated;
}

/**
 * Checks whether the wallet lacked the ETH to pay for a transaction. The
 * transaction hook rewrites error messages and keeps the original on
 * `cause`, so both are checked.
 */
export function isInsufficientEthError(error: unknown): boolean {
  if (!error) {
    return false;
  }

  if (isNativeShortfall(error)) {
    return true;
  }

  const cause = error instanceof Error ? error.cause : undefined;
  return cause !== undefined && cause !== error && isNativeShortfall(cause);
}
