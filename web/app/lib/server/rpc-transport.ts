import "server-only";

import { env } from "@/env";
import { http } from "viem";

export function serverRpcTransport() {
  return http(env.ALCHEMY_RPC_URL);
}
