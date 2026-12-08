"use client";

import React from "react";
import { CircleHelp } from "lucide-react";
import { SupportedToken } from "@/db/schema";
import { parseTokenSymbol, parseTokenAmountWithSymbol } from "@/app/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface CrowdfundDetailsProps {
  hyperlogue: any;
  isZeroAddress: boolean;
  payoutToken?: string;
  participantFee?: string;
  contributionAmount: string;
  shouldJoin: boolean;
  transactionFeePercentage: string;
  agencyFeePercentage: number;
  tokens: SupportedToken[];
  onContributionChange: (value: string) => void;
}

const CrowdfundDetails: React.FC<CrowdfundDetailsProps> = ({
  hyperlogue,
  isZeroAddress,
  payoutToken,
  participantFee,
  contributionAmount,
  shouldJoin,
  transactionFeePercentage,
  agencyFeePercentage,
  tokens,
  onContributionChange,
}) => {
  // Prefer database values over contract values
  const tokenSymbol = hyperlogue?.payoutTokenSymbol || parseTokenSymbol(payoutToken || "", tokens);
  const hasToken = hyperlogue?.payoutTokenSymbol || (!isZeroAddress && payoutToken);
  
  return (
    <>
      <h2 className="text-2xl font-semibold">Financials</h2>
      <div className="grid grid-cols-3 gap-x-8">
        <div>
          <p className="text-gray-500 mb-1 font-medium">
            Token of Exchange
          </p>
          <p className="text-xl font-semibold">
            {hasToken ? tokenSymbol : "None"}
          </p>
        </div>
        <div>
          <p className="text-gray-500 mb-1 font-medium">
            Initiator Contribution
          </p>
          <p className="text-xl font-semibold">
            {hyperlogue?.initiatorContribution
              ? Number(hyperlogue.initiatorContribution).toFixed(3) + " " + tokenSymbol
              : "0.000 " + tokenSymbol
            }
          </p>
        </div>
        <div>
          <p className="text-gray-500 mb-1 font-medium">
            Participation Contribution Minimum
          </p>
          {shouldJoin ? (
            <div className="flex items-center">
              <input
                type="number"
                value={contributionAmount}
                placeholder={String(hyperlogue?.participationContributionMinimum) || "0"}
                onChange={(e) => onContributionChange(e.target.value)}
                className="text-xl font-semibold border rounded p-1 mr-2 w-24"
                min={Number(hyperlogue?.participationContributionMinimum) || 0}
                step="0.001"
              />
              <span className="text-xl font-semibold">
                {tokenSymbol}
              </span>
            </div>
          ) : (
            <p className="text-xl font-semibold">
              {hyperlogue?.participationContributionMinimum 
                ? Number(hyperlogue.participationContributionMinimum).toFixed(3) + " " + tokenSymbol
                : parseTokenAmountWithSymbol(participantFee || "", payoutToken || "", tokens)
              }
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-x-8">
        <div>
          <p className="text-gray-500 mb-1 font-medium">
            Initiator Fee
          </p>
          <p className="text-xl font-semibold">
            {!isNaN(Number(transactionFeePercentage)) 
              ? `+${(Number(transactionFeePercentage) / 100).toFixed(2)}%`
              : "+0.00%"
            }
          </p>
        </div>
        <div />
        <div>
          <div className="flex items-center gap-2">
            <p className="text-gray-500 mb-1 font-medium lg:whitespace-nowrap">
              Initiator Commission
            </p>
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger>
                  <CircleHelp className="h-4 w-4 text-gray-500 mb-1" />
                </TooltipTrigger>
                <TooltipContent>
                  <p>Deducted from the Participation Contributions</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
          <p className="text-xl font-semibold">{`${(Number(agencyFeePercentage) / 100).toFixed(2)}%`}</p>
        </div>
      </div>
    </>
  );
};

export default CrowdfundDetails;