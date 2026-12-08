'use client';

import { Button } from "@/components/ui/button";
import { formatDate } from "@/app/lib/utils";
import { CreditCardIcon } from "lucide-react";
import clsx from "clsx";
import { useState } from "react";
import { toast } from "@/components/ui/use-toast";
import { parseUnits, formatUnits } from "viem";
import { SupportedToken } from "@/db/schema";
import { getChain } from "@/app/wagmiConfig";

export interface Transaction {
  id: string;
  type: "deposit" | "withdrawal" | "hyperlogue_creation" | "hyperlogue_participation" | "agency_commission" | "initiator_contribution" | "participant_contribution" | "participant_earnings" | "initiator_refund" | "participant_refund" | string;
  amount: string;
  platformFee?: string | null;
  contributionFee?: string | null;
  status: string;
  createdAt: string;
  hyperlogueId?: string | null;
  txHash?: string | null;
  metadata?: unknown;
  tokenSymbol?: string;
  tokenAddress?: string;
  hyperlogueData?: {
    title?: string;
    status?: string;
    payoutToken?: string;
    payoutTokenSymbol?: string;
    payoutTokenDecimals?: number;
    participationToken?: string;
    participationTokenSymbol?: string;
    participationTokenDecimals?: number;
  } | null;
}

export default function TransactionsTable({
  transactions = [],
  title = "Transactions",
  showDetails = true,
  showViewDetails = false,
  onViewDetails,
  tokens,
}: {
  transactions: Transaction[];
  title: string;
  showDetails?: boolean;
  showViewDetails?: boolean;
  onViewDetails?: (id: string) => void;
  tokens: SupportedToken[];
}) {
  const [viewingDetails, setViewingDetails] = useState<{ [key: string]: boolean }>({});

  const handleViewDetails = async (transactionId: string) => {
    try {
      setViewingDetails((prev) => ({ ...prev, [transactionId]: true }));

      // If custom onViewDetails handler is provided, use that
      if (onViewDetails) {
        onViewDetails(transactionId);
      } else {
        // Default behavior if no handler provided
        toast({
          title: "Transaction Details",
          description: `Viewing details for transaction ${transactionId}`,
        });
      }
    } catch (error) {
      console.error("Failed to view transaction details:", error);
      toast({
        title: "Error",
        description: "Failed to view transaction details. Please try again.",
        variant: "destructive",
      });
    } finally {
      setViewingDetails((prev) => ({ ...prev, [transactionId]: false }));
    }
  };

  const getTransactionTypeLabel = (type: Transaction['type']) => {
    switch (type) {
      case 'deposit':
        return 'Initiate Hyperlogue';
      case 'withdrawal':
        return 'Participant Earnings';
      case 'hyperlogue_creation':
        return 'Hyperlogue Creation';
      case 'hyperlogue_participation':
        return 'Join Hyperlogue';
      case 'agency_commission':
        return 'Receive Commission';
      case 'initiator_contribution':
        return 'Initiator Contribution';
      case 'participant_contribution':
        return 'Participant Contribution';
      case 'participant_earnings':
        return 'Receive Reward';
      case 'initiator_refund':
        return 'Receive Refund';
      case 'participant_refund':
        return 'Receive Refund';
      default:
        return type;
    }
  };

  const getTransactionSign = (type: Transaction['type']) => {
    switch (type) {
      case 'agency_commission':
      case 'participant_earnings':
      case 'initiator_refund':
      case 'participant_refund':
        return '+';
      case 'deposit':
      case 'withdrawal':
      case 'hyperlogue_creation':
      case 'hyperlogue_participation':
      case 'initiator_contribution':
      case 'participant_contribution':
        return '-';
      default:
        return '';
    }
  };

  const getTransactionSignColor = (type: Transaction['type']) => {
    switch (type) {
      case 'agency_commission':
      case 'participant_earnings':
      case 'initiator_refund':
      case 'participant_refund':
        return 'text-green-600';
      case 'deposit':
      case 'withdrawal':
      case 'hyperlogue_creation':
      case 'hyperlogue_participation':
      case 'initiator_contribution':
      case 'participant_contribution':
        return 'text-red-600';
      default:
        return 'text-gray-600';
    }
  };

  const getStatusColor = (status: Transaction['status']) => {
    switch (status) {
      case 'completed':
        return 'text-green-600';
      case 'pending':
        return 'text-yellow-600';
      case 'failed':
        return 'text-red-600';
      default:
        return 'text-gray-600';
    }
  };


  if (transactions.length === 0) {
    return (
      <div className="w-full">
        <div className="rounded-xl bg-card text-card-foreground p-8">
          <div className="flex flex-col items-center justify-center text-center space-y-4">
            <div className="bg-muted/50 p-3 rounded-full">
              <CreditCardIcon className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-semibold">No Transactions</h3>
            <p className="text-sm text-muted-foreground">
              You don't have any transactions at the moment. New transactions will appear here when they occur.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full">
      <div className="max-h-[70dvh] overflow-auto">
        <div className="inline-block min-w-full align-left">
          <div className=" bg-white text-card-foreground">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="sticky top-0 z-10 bg-white">
                <tr className="border-b data-[state=selected]:bg-muted">
                  <th scope="col" className="w-12 px-4 py-5 text-left"></th>
                  <th
                    scope="col"
                    className="px-4 py-5 min-w-[200px] max-w-[848px] text-left text-sm font-semibold tracking-wider text-muted-foreground"
                  >
                    {title}
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-5 text-left text-sm font-semibold tracking-wider text-muted-foreground"
                  >
                    Amount
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-5 text-left text-sm font-semibold tracking-wider text-muted-foreground"
                  >
                    Contribution Fee
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-5 text-left text-sm font-semibold tracking-wider text-muted-foreground"
                  >
                    Platform Fee
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-5 text-left text-sm font-semibold tracking-wider text-muted-foreground"
                  >
                    Status
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-5 text-left text-sm font-semibold tracking-wider text-muted-foreground"
                  >
                    Date
                  </th>
                  {showDetails && <th scope="col" className="px-4 py-5 w-36"></th>}
                  {showViewDetails && <th scope="col" className="px-4 py-5 w-64"></th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {transactions.map((transaction) => {
                  // Parse the date and time from createdAt
                  let date = "";
                  let time = "";

                  // Try to parse the date
                  if (transaction.createdAt) {
                    try {
                      const dateObj = new Date(transaction.createdAt);

                      // Check if date is valid
                      if (!isNaN(dateObj.getTime())) {
                        date = dateObj.toLocaleDateString();
                        time = dateObj.toLocaleTimeString();
                      } else {
                        date = formatDate(transaction.createdAt);
                        time = "";
                      }
                    } catch (error) {
                      console.error("Error parsing date:", error);
                      date = "Unknown";
                      time = "";
                    }
                  }

                  const tokenSymbol =
                    (transaction.type === 'participant_contribution' || transaction.type === 'hyperlogue_participation')
                      ? (transaction.hyperlogueData?.participationTokenSymbol || transaction.tokenSymbol || "USDT")
                      : (transaction.tokenSymbol || transaction.hyperlogueData?.payoutTokenSymbol || "ETH");

                  return (
                    <tr
                      key={transaction.id}
                      className="border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted"
                    >
                      <td className="whitespace-nowrap pl-6 pr-2 py-5 border-b">
                        <CreditCardIcon className="h-5 w-5 text-muted-foreground" />
                      </td>
                      <td className="p-4 border-b border-gray-200 max-w-[848px]">
                        <div className="max-w-full flex flex-col space-y-2">
                          <div className="text-sm font-bold">
                            {getTransactionTypeLabel(transaction.type)}
                          </div>
                          {transaction.hyperlogueData?.title && (
                            <div className="text-sm text-gray-500">
                              Hyperlogue: {transaction.hyperlogueData.title}
                            </div>
                          )}
                          {transaction.hyperlogueId && !transaction.hyperlogueData?.title && (
                            <div className="text-sm text-gray-500">
                              Hyperlogue ID: {transaction.hyperlogueId}
                            </div>
                          )}
                          {transaction.txHash && (
                            <div className="text-sm text-gray-500 max-w-[200px] sm:max-w-none">
                              <span className="hidden sm:inline">Transaction Hash: {transaction.txHash}</span>
                              <span className="sm:hidden">Hash: {transaction.txHash.slice(0, 10)}...{transaction.txHash.slice(-6)}</span>
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-5 border-b">
                        <p className={`text-sm ${getTransactionSignColor(transaction.type)}`}>
                          {getTransactionSign(transaction.type)}{`${String(transaction.amount) || "0"}  ${tokenSymbol}`}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-5 border-b">
                        {transaction.contributionFee != null && (
                          <p className="text-sm text-muted-foreground">
                            {`${transaction.contributionFee} ${tokenSymbol}`}
                          </p>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-5 border-b">
                        {transaction.platformFee != null && (
                          <p className="text-sm text-muted-foreground">
                            {`${transaction.platformFee} ETH`}
                          </p>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-5 border-b">
                        <p className={clsx('text-sm capitalize', getStatusColor(transaction.status))}>
                          {transaction.status}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-5 border-b">
                        <p className="text-sm text-muted-foreground">{date}</p>
                        <p className="text-sm text-muted-foreground">{time}</p>
                      </td>
                      {showDetails && <td className="whitespace-nowrap px-4 py-5 border-b">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="w-full inline-flex"
                          onClick={() => {
                            if (transaction.txHash) {
                              window.open(
                                `${getChain().blockExplorers.default.url}/tx/${transaction.txHash}`,
                                "_blank",
                                "noopener,noreferrer",
                              );
                            }
                          }}
                          disabled={!transaction.txHash}
                        >
                          {transaction.txHash ? "Txn Info" : "No Hash"}
                        </Button>
                      </td>}
                      {showViewDetails && <td className="whitespace-nowrap px-4 py-5 border-b">
                        <Button
                          variant="outline"
                          className={`w-full ${showDetails ? "border-2 border-black" : ""}`}
                          textBold
                          onClick={() => handleViewDetails(transaction.id)}
                          disabled={viewingDetails[transaction.id]}
                        >
                          {viewingDetails[transaction.id] ? "Loading..." : "View Details"}
                        </Button>
                      </td>}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
