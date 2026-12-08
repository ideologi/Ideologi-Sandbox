"use client";

import { useState, useEffect } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/app/lib/utils";
import { EditToken } from "./edit-token";
import { DeleteToken } from "./delete-token";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogClose,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "@/components/ui/use-toast";
import { getCsrfHeaders } from "@/app/lib/client/csrf";

export type SupportedToken = {
  id: string;
  name: string;
  symbol: string;
  logo: string | null;
  decimals: number;
  address: string;
  creationAllowed: boolean;
  active: boolean;
  createdAt: string;
  updatedAt: string;
};

export const TokenClient = ({ tokens }: { tokens: SupportedToken[] }) => {
  const [localTokens, setLocalTokens] = useState<SupportedToken[]>(tokens);
  const [selectedToken, setSelectedToken] = useState<SupportedToken | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);

  // Update local tokens when props change
  useEffect(() => {
    setLocalTokens(tokens);
  }, [tokens]);

  const updateTokenStatus = async (id: string, field: "active" | "creationAllowed", value: boolean, event?: React.MouseEvent) => {
    // Prevent row click when clicking on toggle
    if (event) {
      event.stopPropagation();
    }

    try {
      const response = await fetch(`/api/admin/tokens/${id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...getCsrfHeaders(),
        },
        body: JSON.stringify({ [field]: value }),
      });

      if (!response.ok) {
        throw new Error("Failed to update token status");
      }

      setLocalTokens(
        localTokens.map((token) =>
          token.id === id ? { ...token, [field]: value } : token
        )
      );

      // Also update selected token if it's the one being modified
      if (selectedToken && selectedToken.id === id) {
        setSelectedToken({
          ...selectedToken,
          [field]: value
        });
      }

      toast({
        title: "Success",
        description: `Token ${field === "active" ? "activation" : "creation permission"} updated`,
        variant: "default",
      });
    } catch (error) {
      console.error("Error updating token status:", error);
      toast({
        title: "Error",
        description: "Failed to update token status",
        variant: "destructive",
      });
    }
  };

  const handleDelete = (id: string) => {
    setLocalTokens(localTokens.filter((token) => token.id !== id));

    // Close details dialog if the deleted token was selected
    if (selectedToken && selectedToken.id === id) {
      setDetailsOpen(false);
      setSelectedToken(null);
    }
  };

  const handleUpdate = (updatedToken: SupportedToken) => {
    setLocalTokens(
      localTokens.map((token) =>
        token.id === updatedToken.id ? updatedToken : token
      )
    );

    // Also update selected token if it's the one being modified
    if (selectedToken && selectedToken.id === updatedToken.id) {
      setSelectedToken(updatedToken);
    }
  };

  const handleRowClick = (token: SupportedToken) => {
    setSelectedToken(token);
    setDetailsOpen(true);
  };

  return (
    <>
      <div className="rounded-md border overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead className="py-3 px-4 font-semibold">Name</TableHead>
              <TableHead className="py-3 px-4 font-semibold">Symbol</TableHead>
              <TableHead className="py-3 px-4 font-semibold">Decimals</TableHead>
              <TableHead className="py-3 px-4 font-semibold">Address</TableHead>
              <TableHead className="py-3 px-4 font-semibold text-center">Active</TableHead>
              <TableHead className="py-3 px-4 font-semibold text-center">Creation Allowed</TableHead>
              <TableHead className="py-3 px-4 font-semibold">Created At</TableHead>
              <TableHead className="py-3 px-4 font-semibold text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {localTokens.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="h-40 text-center">
                  <div className="flex flex-col items-center justify-center text-muted-foreground">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      className="h-12 w-12 mb-2 text-gray-300"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.5}
                        d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                      />
                    </svg>
                    <p className="text-lg font-medium">No tokens found</p>
                    <p className="text-sm mt-1">Use the "Add New Token" button to create one</p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              localTokens.map((token) => (
                <TableRow
                  key={token.id}
                  className="hover:bg-muted/50 cursor-pointer"
                  onClick={() => handleRowClick(token)}
                >
                  <TableCell className="py-3 px-4 font-medium">{token.name}</TableCell>
                  <TableCell className="py-3 px-4">
                    <span className="px-2 py-1 bg-slate-100 rounded-md text-xs font-semibold">
                      {token.symbol}
                    </span>
                  </TableCell>
                  <TableCell className="py-3 px-4">{token.decimals}</TableCell>
                  <TableCell className="py-3 px-4 max-w-[150px] truncate" title={token.address}>
                    <code className="px-2 py-1 bg-slate-100 rounded-md text-xs">
                      {token.address.substring(0, 6)}...{token.address.substring(token.address.length - 4)}
                    </code>
                  </TableCell>
                  <TableCell className="py-3 px-4 text-center" onClick={(e) => e.stopPropagation()}>
                    <div className="flex items-center justify-center">
                      <Switch
                        id={`active-${token.id}`}
                        checked={token.active}
                        onCheckedChange={(checked) =>
                          updateTokenStatus(token.id, "active", checked)
                        }
                        className="border border-gray-300 data-[state=checked]:bg-green-500"
                      />
                    </div>
                  </TableCell>
                  <TableCell className="py-3 px-4 text-center" onClick={(e) => e.stopPropagation()}>
                    <div className="flex items-center justify-center">
                      <Switch
                        id={`creation-${token.id}`}
                        checked={token.creationAllowed}
                        onCheckedChange={(checked) =>
                          updateTokenStatus(token.id, "creationAllowed", checked)
                        }
                        className="border border-gray-300 data-[state=checked]:bg-blue-500"
                      />
                    </div>
                  </TableCell>
                  <TableCell className="py-3 px-4">{formatDate(token.createdAt)}</TableCell>
                  <TableCell className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                    <div className="flex justify-end space-x-2">
                      <EditToken token={token} onUpdate={handleUpdate} />
                      <DeleteToken id={token.id} onDelete={handleDelete} />
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Token Details Dialog */}
      <Dialog open={detailsOpen} onOpenChange={setDetailsOpen}>
        <DialogContent className="sm:max-w-[550px]">
          {selectedToken && (
            <>
              <DialogHeader>
                <DialogTitle className="text-xl">Token Details</DialogTitle>
                <DialogDescription>
                  Detailed information about {selectedToken.name} ({selectedToken.symbol})
                </DialogDescription>
              </DialogHeader>

              <div className="grid grid-cols-2 gap-4 py-4">
                <div className="space-y-1">
                  <h4 className="text-sm font-medium text-muted-foreground">Name</h4>
                  <p className="text-base font-medium">{selectedToken.name}</p>
                </div>

                <div className="space-y-1">
                  <h4 className="text-sm font-medium text-muted-foreground">Symbol</h4>
                  <p>
                    <span className="px-2 py-1 bg-slate-100 rounded-md text-sm font-semibold">
                      {selectedToken.symbol}
                    </span>
                  </p>
                </div>

                <div className="space-y-1">
                  <h4 className="text-sm font-medium text-muted-foreground">Decimals</h4>
                  <p className="text-base">{selectedToken.decimals}</p>
                </div>

                <div className="space-y-1">
                  <h4 className="text-sm font-medium text-muted-foreground">Status</h4>
                  <div className="flex space-x-3">
                    <div className="flex items-center space-x-1">
                      <span className={`h-2 w-2 rounded-full ${selectedToken.active ? 'bg-green-500' : 'bg-red-500'}`}></span>
                      <span className="text-sm">{selectedToken.active ? 'Active' : 'Inactive'}</span>
                    </div>
                    <div className="flex items-center space-x-1">
                      <span className={`h-2 w-2 rounded-full ${selectedToken.creationAllowed ? 'bg-blue-500' : 'bg-red-500'}`}></span>
                      <span className="text-sm">{selectedToken.creationAllowed ? 'Creation Allowed' : 'Creation Restricted'}</span>
                    </div>
                  </div>
                </div>

                <div className="col-span-2 space-y-1">
                  <h4 className="text-sm font-medium text-muted-foreground">Logo URL</h4>
                  {selectedToken.logo ? (
                    <code className="px-3 py-2 bg-slate-100 rounded-md text-xs block break-all">
                      {selectedToken.logo}
                    </code>
                  ) : (
                    <p className="text-sm text-muted-foreground">Not set</p>
                  )}
                </div>

                <div className="col-span-2 space-y-1">
                  <h4 className="text-sm font-medium text-muted-foreground">Contract Address</h4>
                  <code className="px-3 py-2 bg-slate-100 rounded-md text-xs block break-all">
                    {selectedToken.address}
                  </code>
                </div>

                <div className="space-y-1">
                  <h4 className="text-sm font-medium text-muted-foreground">Created At</h4>
                  <p className="text-sm">{formatDate(selectedToken.createdAt)}</p>
                </div>

                <div className="space-y-1">
                  <h4 className="text-sm font-medium text-muted-foreground">Last Updated</h4>
                  <p className="text-sm">{formatDate(selectedToken.updatedAt)}</p>
                </div>
              </div>

              <DialogFooter className="flex space-x-2 justify-end">
                <div className="space-x-2">
                  <EditToken token={selectedToken} onUpdate={handleUpdate} />
                  <DeleteToken id={selectedToken.id} onDelete={handleDelete} />
                  <DialogClose asChild>
                    <Button variant="outline">Close</Button>
                  </DialogClose>
                </div>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};
