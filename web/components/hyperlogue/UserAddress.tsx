"use client";

import { usePrivy } from "@privy-io/react-auth";
import { useEffect } from "react";
import { publicClient } from "@/app/lib/client";
import { formatEther } from "viem";

export default function UserAddress() {
  const { user } = usePrivy();

  useEffect(() => {
    async function getBalance() {
      if (!user?.wallet?.address) return;

      try {
        const balance = await publicClient.getBalance({
          address: user.wallet.address as `0x${string}`,
        });

      } catch (error) {
        console.error("Error fetching balance:", error);
      }
    }

    getBalance();
  }, [user?.wallet?.address]);

  return null; // This component doesn't render anything, it just logs the address and balance
}
