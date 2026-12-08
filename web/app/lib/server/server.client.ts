import { env } from "@/env";
import { createWalletClient } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { decryptPrivateKey } from "./kms";
import { getChain } from "@/app/wagmiConfig";
import { serverRpcTransport } from "./rpc-transport";

export const chain = getChain();

function makeWalletClient(privateKey: `0x${string}`) {
  return createWalletClient({
    account: privateKeyToAccount(privateKey),
    chain,
    transport: serverRpcTransport(),
  });
}

type ServerWalletClient = ReturnType<typeof makeWalletClient>;

// Cached wallet client instances — initialized once per process.
let walletClientInstance: ServerWalletClient | null = null;
let refundWalletClientInstance: ServerWalletClient | null = null;
let postPayoutRootWalletClientInstance: ServerWalletClient | null = null;

export async function getWalletClient(): Promise<ServerWalletClient> {
  if (!walletClientInstance) {
    const privateKey = await decryptPrivateKey(env.SIGNER_PRIVATE_KEY);
    walletClientInstance = makeWalletClient(privateKey);
  }
  return walletClientInstance;
}

export async function getRefundWalletClient(): Promise<ServerWalletClient> {
  if (!refundWalletClientInstance) {
    const privateKey = await decryptPrivateKey(env.REFUND_PRIVATE_KEY);
    refundWalletClientInstance = makeWalletClient(privateKey);
  }
  return refundWalletClientInstance;
}

export async function getPostPayoutRootWalletClient(): Promise<ServerWalletClient> {
  if (!postPayoutRootWalletClientInstance) {
    const privateKey = await decryptPrivateKey(env.POST_PAYOUT_ROOT_PRIVATE_KEY);
    postPayoutRootWalletClientInstance = makeWalletClient(privateKey);
  }
  return postPayoutRootWalletClientInstance;
}
