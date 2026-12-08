import { createPublicClient, http } from "viem";
import { getChain } from "../wagmiConfig";
import { env } from "@/env";

export const chain = getChain();

export const publicClient = createPublicClient({
  chain,
  transport: http(env.NEXT_PUBLIC_ALCHEMY_RPC_URL),
});
