import "server-only";

import { createPublicClient } from "viem";
import { getChain } from "@/app/wagmiConfig";
import { serverRpcTransport } from "./rpc-transport";

export const chain = getChain();

export const publicClient = createPublicClient({
  chain,
  transport: serverRpcTransport(),
});
