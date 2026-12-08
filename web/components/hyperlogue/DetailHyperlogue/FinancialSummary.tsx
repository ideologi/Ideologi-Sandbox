"use client";
import React from "react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { CircleHelp } from "lucide-react";

interface FinancialSummaryProps {
  hyperlogueType: number;
  isZeroAddress: boolean;
  tokenSymbol: string;
  payoutAmountDisplay: React.ReactNode;
  transactionFeePercentage: string;
  agencyFeePercentage: number;
  participationFeeDisplay: React.ReactNode;
}

const FinancialSummary: React.FC<FinancialSummaryProps> = ({
  hyperlogueType,
  isZeroAddress,
  tokenSymbol,
  payoutAmountDisplay,
  transactionFeePercentage,
  agencyFeePercentage,
  participationFeeDisplay,
}) => {
  // Don't render anything for crowdfund or token exchange types - their respective detail components handle the financial display
  if (hyperlogueType === 0 /* Crowdfund */ || hyperlogueType === 2 /* Token Exchange */) {
    return null;
  }

  return (
    <section className="space-y-6">
      <h2 className="text-2xl font-semibold">Financials</h2>
      
      {/* Add financial content for other hyperlogue types here if needed */}
    </section>
  );
};

export default FinancialSummary;
