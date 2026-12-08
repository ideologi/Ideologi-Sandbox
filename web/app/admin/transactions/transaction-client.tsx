"use client";

import { columns } from "./columns";
import { DataTable } from "@/components/ui/data-table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { formatDate } from "@/app/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useState, useRef, useEffect } from "react";
import { Transaction } from "./types";
import { ColumnDef, Row } from "@tanstack/react-table";
import { Copy, ExternalLink, Check } from "lucide-react";
import { useToast } from "@/app/hooks/use-toast";
import { getChain } from "@/app/wagmiConfig";

interface TransactionClientProps {
  transactions: Transaction[];
}

export function TransactionClient({ transactions }: TransactionClientProps) {
  const [selectedTransaction, setSelectedTransaction] = useState<Transaction | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [copiedHash, setCopiedHash] = useState(false);
  const { toast } = useToast();
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Handle transaction selection and dialog display
  const handleRowClick = (transaction: Transaction) => {
    setSelectedTransaction(transaction);
    setIsDialogOpen(true);
  };

  // Handle copy hash to clipboard
  const copyHashToClipboard = async (hash: string) => {
    try {
      await navigator.clipboard.writeText(hash);
      setCopiedHash(true);

      // Clear any existing timeout
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }

      // Set new timeout and store reference
      timeoutRef.current = setTimeout(() => setCopiedHash(false), 2000);
      toast({
        title: "Copied!",
        description: "Transaction hash copied to clipboard",
      });
    } catch (err) {
      console.error("Failed to copy hash:", err);
      toast({
        title: "Failed to copy",
        description: "Could not copy transaction hash to clipboard",
        variant: "destructive",
      });
    }
  };

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  // Handle opening explorer link
  const openExplorerLink = (hash: string) => {
    const explorerUrl = `${getChain().blockExplorers.default.url}/tx/${hash}`;
    window.open(explorerUrl, "_blank", "noopener,noreferrer");
  };

  // Add enhanced columns with row click handler
  const enhancedColumns: ColumnDef<Transaction>[] = [
    ...columns,
    {
      id: "actions",
      cell: ({ row }: { row: Row<Transaction> }) => {
        const transaction = row.original as Transaction;
        return (
          <Button
            variant="outline"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              handleRowClick(transaction);
            }}
            className="whitespace-nowrap"
          >
            View Details
          </Button>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <div className="w-full overflow-x-auto rounded-md border">
        <DataTable
          columns={enhancedColumns}
          data={transactions}
          onRowClick={handleRowClick}
        />
      </div>

      {/* Transaction Details Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-2 bg-muted/20">
            <DialogTitle className="text-xl font-semibold">Transaction Details</DialogTitle>
          </DialogHeader>
          {selectedTransaction && (
            <div className="p-6 space-y-6 max-h-[80vh] overflow-auto">
              <Card className="border-0 shadow-sm">
                <CardContent className="p-6">
                  <h3 className="text-lg font-semibold mb-4 text-primary">Transaction Information</h3>
                  <div className="space-y-4">
                    <div className="flex justify-between items-center py-2 border-b">
                      <Label className="text-sm font-medium text-muted-foreground">Transaction ID</Label>
                      <span className="font-medium text-sm truncate max-w-[300px]">{selectedTransaction.id}</span>
                    </div>
                    <div className="flex justify-between items-center py-2 border-b">
                      <Label className="text-sm font-medium text-muted-foreground">Amount</Label>
                      <span className="font-semibold text-base">
                        {new Intl.NumberFormat("en-US", {
                          style: "currency",
                          currency: "USD",
                        }).format(parseFloat(selectedTransaction.amount))}
                      </span>
                    </div>
                    <div className="flex justify-between items-center py-2 border-b">
                      <Label className="text-sm font-medium text-muted-foreground">Type</Label>
                      <Badge variant="outline" className="capitalize px-3 py-1">
                        {selectedTransaction.type.replace(/_/g, ' ')}
                      </Badge>
                    </div>
                    <div className="flex justify-between items-center py-2 border-b">
                      <Label className="text-sm font-medium text-muted-foreground">Status</Label>
                      <Badge
                        className="capitalize px-3 py-1"
                        variant={
                          selectedTransaction.status === "completed"
                            ? "default"
                            : selectedTransaction.status === "pending"
                              ? "secondary"
                              : "destructive"
                        }
                      >
                        {selectedTransaction.status}
                      </Badge>
                    </div>
                    <div className="flex justify-between items-center py-2 border-b">
                      <Label className="text-sm font-medium text-muted-foreground">Date</Label>
                      <span className="font-medium text-sm">{formatDate(selectedTransaction.createdAt)}</span>
                    </div>
                    <div className="flex justify-between items-center py-2 border-b">
                      <Label className="text-sm font-medium text-muted-foreground">Hash</Label>
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm truncate max-w-[200px]" title={selectedTransaction.txHash || undefined}>
                          {selectedTransaction.txHash || 'N/A'}
                        </span>
                        {selectedTransaction.txHash && (
                          <div className="flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 w-8 p-0"
                              onClick={() => copyHashToClipboard(selectedTransaction.txHash!)}
                              title="Copy hash"
                            >
                              {copiedHash ? (
                                <Check className="h-4 w-4 text-green-600" />
                              ) : (
                                <Copy className="h-4 w-4" />
                              )}
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 w-8 p-0"
                              onClick={() => openExplorerLink(selectedTransaction.txHash!)}
                              title={`View on ${getChain().blockExplorers.default.name}`}
                            >
                              <ExternalLink className="h-4 w-4" />
                            </Button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {selectedTransaction.user && (
                <Card className="border-0 shadow-sm">
                  <CardContent className="p-6">
                    <h3 className="text-lg font-semibold mb-4 text-primary">User Information</h3>
                    <div className="space-y-4">
                      <div className="flex justify-between items-center py-2 border-b">
                        <Label className="text-sm font-medium text-muted-foreground">Name</Label>
                        <span className="font-medium text-sm">
                          {`${selectedTransaction.user.firstName || ''} ${selectedTransaction.user.lastName || ''}`.trim() || 'N/A'}
                        </span>
                      </div>
                      <div className="flex justify-between items-center py-2 border-b">
                        <Label className="text-sm font-medium text-muted-foreground">Email</Label>
                        <span className="font-medium text-sm overflow-hidden text-ellipsis max-w-[300px]">
                          {selectedTransaction.user.email || 'N/A'}
                        </span>
                      </div>
                      <div className="flex justify-between items-center py-2 border-b">
                        <Label className="text-sm font-medium text-muted-foreground">Username</Label>
                        <span className="font-medium text-sm overflow-hidden text-ellipsis max-w-[300px]">
                          {selectedTransaction.user.username || 'N/A'}
                        </span>
                      </div>
                      <div className="flex justify-between items-center py-2 border-b">
                        <Label className="text-sm font-medium text-muted-foreground">User ID</Label>
                        <span className="font-medium text-sm truncate max-w-[300px]">{selectedTransaction.userId}</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
