"use client";

import { useCallback } from "react";
import { useWallets } from "@privy-io/react-auth";
import { useSmartWallets } from "@privy-io/react-auth/smart-wallets";
import { createClient, http, rpcSchema, type EIP1193Provider } from "viem";
import { entryPoint07Address } from "viem/account-abstraction";
import { createSmartAccountClient } from "permissionless";
import { toKernelSmartAccount } from "permissionless/accounts";
import { z } from "zod";
import { chain, publicClient } from "@/app/lib/client";
import { env } from "@/env";

const ZERODEV_BUNDLER_URL = `https://rpc.zerodev.app/api/v3/${env.NEXT_PUBLIC_ZERODEV_PROJECT_ID}/chain/${chain.id}`;

// Must match the smart wallets Privy deploys (Kernel v3.1, ECDSA validator,
// EntryPoint v0.7), otherwise signatures are rejected on-chain.
const KERNEL_VERSION = "0.3.1";

const hexQuantity = z.string().regex(/^0x[0-9a-fA-F]+$/);

const zeroDevGasPriceSchema = z.object({
  standard: z.object({
    maxFeePerGas: hexQuantity,
    maxPriorityFeePerGas: hexQuantity,
  }),
});

type ZeroDevBundlerRpcSchema = [
  {
    Method: "zd_getUserOperationGasPrice";
    Parameters: [];
    ReturnType: unknown;
  },
];

const zeroDevBundlerClient = createClient({
  chain,
  transport: http(ZERODEV_BUNDLER_URL),
  rpcSchema: rpcSchema<ZeroDevBundlerRpcSchema>(),
});

/**
 * Client for the user's Privy smart wallet that bypasses the gas sponsorship
 * paymaster configured in the Privy dashboard, so the wallet pays its own gas.
 */
export function useUnsponsoredSmartAccount() {
  const { wallets } = useWallets();
  const { client: smartWalletClient } = useSmartWallets();

  const getClient = useCallback(async () => {
    const smartWalletAddress = smartWalletClient?.account?.address;
    const embeddedWallet = wallets.find(
      (wallet) =>
        wallet.walletClientType === "privy" ||
        wallet.walletClientType === "privy-v2",
    );

    if (!smartWalletAddress || !embeddedWallet) {
      throw new Error("Wallet is not ready. Please try again.");
    }

    const provider = await embeddedWallet.getEthereumProvider();

    const account = await toKernelSmartAccount({
      client: publicClient,
      owners: [provider as EIP1193Provider],
      version: KERNEL_VERSION,
      entryPoint: { address: entryPoint07Address, version: "0.7" },
      address: smartWalletAddress,
    });

    return createSmartAccountClient({
      account,
      chain,
      client: publicClient,
      bundlerTransport: http(ZERODEV_BUNDLER_URL),
      userOperation: {
        estimateFeesPerGas: async () => {
          const { standard } = zeroDevGasPriceSchema.parse(
            await zeroDevBundlerClient.request({
              method: "zd_getUserOperationGasPrice",
              params: [],
            }),
          );

          return {
            maxFeePerGas: BigInt(standard.maxFeePerGas),
            maxPriorityFeePerGas: BigInt(standard.maxPriorityFeePerGas),
          };
        },
      },
    });
  }, [smartWalletClient, wallets]);

  return { getClient };
}
