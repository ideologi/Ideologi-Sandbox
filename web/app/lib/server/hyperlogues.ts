import "server-only";

import { publicClient } from "./public-client";
import { hlAddress } from "../constants";
import { HyperLogue_ABI } from "../contract";

export async function getHyperlogueDetailsMulticall(ids: string[]) {
  if (!ids.length || ids.length > 15) {
    throw new Error("Number of hyperlogues must be between 1 and 15");
  }

  const contractDetails = {
    address: hlAddress as `0x${string}`,
    abi: HyperLogue_ABI,
  };

  const contracts = ids.map((id) => ({
    ...contractDetails,
    functionName: "getHyperlogue" as const,
    args: [id] as const,
  }));

  return publicClient.multicall({
    contracts,
  });
}
