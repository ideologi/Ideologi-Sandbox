import { formatEther } from "viem";

export type UserOpCall = {
  to: `0x${string}`;
  value?: bigint;
  data?: `0x${string}`;
};

export type UserOperationFeeClient = {
  account?: { address: `0x${string}` };
  prepareUserOperation: (parameters: { calls: UserOpCall[] }) => Promise<{
    callGasLimit: bigint;
    verificationGasLimit: bigint;
    preVerificationGas: bigint;
    maxFeePerGas?: bigint;
  }>;
};

// Headroom over the quote, which can rise before the operation is submitted.
const FEE_BUFFER_BPS = 2500n;

export function formatUserOperationFeeEth(feeWei: bigint): string {
  const formatted = formatEther(feeWei);
  const numeric = Number(formatted);
  if (!Number.isFinite(numeric)) {
    return `${formatted} ETH`;
  }
  return `${numeric.toFixed(6)} ETH`;
}

export async function estimateUserOperationFeeWei(
  walletClient: UserOperationFeeClient,
  calls: UserOpCall[],
): Promise<bigint> {
  if (!walletClient.account) {
    throw new Error("Smart wallet is not ready.");
  }
  if (calls.length === 0) {
    throw new Error("Cannot estimate network fees without a transaction.");
  }

  const userOperation = await walletClient.prepareUserOperation({ calls });

  const maxFeePerGas = userOperation.maxFeePerGas;
  if (!maxFeePerGas) {
    throw new Error("Unable to determine the current network fee.");
  }

  // Paymaster limits are omitted: sponsorship is off, so those fields are zero.
  const gasLimit =
    userOperation.callGasLimit +
    userOperation.verificationGasLimit +
    userOperation.preVerificationGas;

  const rawFee = gasLimit * maxFeePerGas;
  return rawFee + (rawFee * FEE_BUFFER_BPS) / 10000n;
}
