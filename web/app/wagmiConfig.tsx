import { createConfig } from "@privy-io/wagmi";
import { http } from "wagmi";
import type { Chain } from "viem";
import { baseSepolia, base, arbitrum, mainnet } from "viem/chains";
import { env } from "@/env";

const selectChain = (chainId: string) => {
  switch (chainId) {
    case "42161":
      return arbitrum;
    case "84532":
      return baseSepolia;
    case "8453":
      return base;
    case "1":
      return mainnet;
    default:
      return base;
  }
};

// Viem ships each chain with a free public RPC that rejects browser origins.
// Privy reads the endpoint off the chain object it is handed rather than from
// the transports below, so the app's own RPC has to be attached here.
const withAppRpc = <T extends Chain>(chain: T): T =>
  ({
    ...chain,
    rpcUrls: {
      ...chain.rpcUrls,
      default: { http: [env.NEXT_PUBLIC_ALCHEMY_RPC_URL] },
    },
  }) as T;

export const getChain = (chainId: string = env.NEXT_PUBLIC_CHAIN_ID) =>
  withAppRpc(selectChain(chainId));

const chain = getChain();

export const config = createConfig({
  chains: [chain],
  transports: {
    [baseSepolia.id]: http(env.NEXT_PUBLIC_ALCHEMY_RPC_URL),
    [base.id]: http(env.NEXT_PUBLIC_ALCHEMY_RPC_URL),
    [arbitrum.id]: http(env.NEXT_PUBLIC_ALCHEMY_RPC_URL),
    [mainnet.id]: http(env.NEXT_PUBLIC_ALCHEMY_RPC_URL),
  },
});
