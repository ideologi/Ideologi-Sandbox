"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { formatUnits } from "viem";
import { getHyperlogueDetailsMulticall } from "@/app/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { HyperlogueCategory } from "@/app/lib/constants";

type Token = {
  id: string;
  name: string;
  symbol: string;
  address: string;
  decimals: number;
  logo?: string | null;
  creationAllowed: boolean | null;
  active: boolean | null;
  createdAt: string;
  updatedAt: string;
};

export default function HyperloguePayoutDisplay({
  hyperlogueId,
  initialAmount,
  initialSymbol = "USDC",
  tokens = [],
  hyperlogueType = HyperlogueCategory.CROWDFUND,
}: {
  hyperlogueId: string;
  initialAmount?: string | number;
  initialSymbol?: string;
  tokens?: Token[];
  hyperlogueType?: HyperlogueCategory;
}) {
  const [loading, setLoading] = useState(true);
  const [payoutAmount, setPayoutAmount] = useState<string | undefined>(
    initialAmount?.toString(),
  );
  const [tokenSymbol, setTokenSymbol] = useState<string>(initialSymbol || "");
  const [currentToken, setCurrentToken] = useState<Token | null>(null);

  // Find token by symbol from provided tokens
  useEffect(() => {
    if (tokens.length > 0 && initialSymbol) {
      const token = tokens.find((t) => t.symbol === initialSymbol);
      if (token) {
        setCurrentToken(token);
      }
    }
  }, [tokens, initialSymbol]);

  useEffect(() => {
    const fetchDetails = async () => {
      try {
        setLoading(true);
        const results = await getHyperlogueDetailsMulticall([hyperlogueId]);

        if (results[0].status === "success" && results[0].result) {
          const details = results[0].result;

          // Find token by address from on-chain data
          let token = null;
          if (details.payoutToken) {
            token = tokens.find(
              (t) =>
                t.address.toLowerCase() === details.payoutToken.toLowerCase(),
            );
          }

          // If token not found, try to use initial token or default to first available
          if (!token && initialSymbol) {
            token = tokens.find((t) => t.symbol === initialSymbol);
          }

          const decimals = token?.decimals || 18;
          if (token) {
            setCurrentToken(token);
            setTokenSymbol(token.symbol);
          }

          if (details.payoutAmount) {
            if (!details.payoutAmount || details.payoutAmount === 0n) {
              setPayoutAmount("0");
            } else {
              setPayoutAmount(formatUnits(details.payoutAmount, decimals));
            }
          }
        }
      } catch (error) {
        console.error("Error fetching hyperlogue details:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchDetails();
  }, [hyperlogueId, initialAmount, initialSymbol]);

  if (loading) {
    return (
      <div className="flex items-center space-x-2">
        <Skeleton className="h-5 w-5 rounded-full" />
        <Skeleton className="h-4 w-24" />
      </div>
    );
  }

  return (
    <div className="flex items-center space-x-2">
      {hyperlogueType === HyperlogueCategory.FREE ? (
        <span className="font-[400]">Free Participation</span>
      ) : (
        <>
          <Image
            src={currentToken?.logo || "/placeholder.png"}
            alt={tokenSymbol}
            width={20}
            height={20}
          />
          <span className="font-[400]">{`${Number(payoutAmount)?.toFixed(2) || 0} ${tokenSymbol}`}</span>
        </>
      )}
    </div>
  );
}
