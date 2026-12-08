"use client";

import React from "react";

interface TokenExchangeDetailsProps {
  hyperlogue: any;
}

const TokenExchangeDetails: React.FC<TokenExchangeDetailsProps> = ({
  hyperlogue,
}) => {
  return (
    <>
      <h2 className="text-2xl font-semibold">Financials</h2>
      <div className="grid grid-cols-3 gap-x-8">
        <div>
          <p className="text-gray-500 mb-1 font-medium">
            Participation Token
          </p>
          <p className="text-xl font-semibold">
            {hyperlogue?.participationTokenSymbol || "N/A"}
          </p>
        </div>
        <div>
          <p className="text-gray-500 mb-1 font-medium">
            Initiator Token
          </p>
          <p className="text-xl font-semibold">
            {hyperlogue?.initiatorTokenSymbol || "N/A"}
          </p>
        </div>
        <div>
          <p className="text-gray-500 mb-1 font-medium">
            Participation Contribution Amount
          </p>
          <p className="text-xl font-semibold">
            {hyperlogue?.participationContributionMinimum || "0"} {hyperlogue?.participationTokenSymbol || ""}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-x-8">
        <div>
          <p className="text-gray-500 mb-1 font-medium">
            Initiator Contribution
          </p>
          <p className="text-xl font-semibold">
            {Number(hyperlogue?.initiatorContribution || 0).toFixed(3)} {hyperlogue?.initiatorTokenSymbol || ""}
          </p>
        </div>
        <div />
      </div>
    </>
  );
};

export default TokenExchangeDetails;