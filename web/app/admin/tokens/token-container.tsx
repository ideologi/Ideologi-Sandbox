"use client";

import { useState, useEffect } from "react";
import { TokenClient, SupportedToken } from "./token-client";
import { CreateToken } from "./create-token";
import { Coins } from "lucide-react";
import { CardTitle } from "@/components/ui/card";

// Define a type for the token data coming from the database
export type TokenData = {
  id: string;
  name: string;
  symbol: string;
  logo: string | null;
  decimals: number;
  address: string;
  creationAllowed: boolean | null;
  active: boolean | null;
  createdAt: string;
  updatedAt: string;
};

type TokenContainerProps = {
  initialTokens: TokenData[];
};

export function TokenContainer({ initialTokens }: TokenContainerProps) {
  // Convert the token data to the SupportedToken type by ensuring boolean values
  const convertToSupportedToken = (token: TokenData): SupportedToken => ({
    id: token.id,
    name: token.name,
    symbol: token.symbol,
    logo: token.logo,
    decimals: token.decimals,
    address: token.address,
    creationAllowed: token.creationAllowed === true,
    active: token.active === true,
    createdAt: token.createdAt,
    updatedAt: token.updatedAt,
  });

  const [tokens, setTokens] = useState<SupportedToken[]>(
    initialTokens.map(convertToSupportedToken)
  );

  // Update tokens when initialTokens change (when filters are applied)
  useEffect(() => {
    setTokens(initialTokens.map(convertToSupportedToken));
  }, [initialTokens]);

  const handleTokenCreated = (newToken: SupportedToken) => {
    setTokens((prevTokens) => [...prevTokens, newToken]);
  };

  return (
    <>
      <div className="flex justify-between items-center">
        <div>
          <CardTitle className="text-xl font-semibold text-primary flex items-center gap-2">
            <Coins className="h-5 w-5" />
            Token Management
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Manage the tokens supported by the platform
          </p>
        </div>
        <CreateToken onTokenCreated={handleTokenCreated} />
      </div>
      <div className="mt-6">
        <TokenClient tokens={tokens} />
      </div>
    </>
  );
}
