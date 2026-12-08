"use client";

import { useState, useEffect, useRef } from "react";
import { LogOut, User as UserIcon, Settings, CreditCard, Copy, Bookmark, Loader2, DollarSign, AlertCircle, FileText } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { usePrivy } from "@privy-io/react-auth";
import { useRouter } from "next/navigation";
import { useAuthPrompt } from "@/app/ui/auth/AuthModalProvider";
import { useTokenManager } from "@/app/hooks/useTokenManager";
import Link from "next/link";
import { encodeFunctionData, erc20Abi, formatEther, formatUnits, parseUnits } from "viem";
import { publicClient } from "@/app/lib/client";
import { toast } from "@/components/ui/use-toast";
import { PublicUser } from "@/app/lib/data/auth";
import {
  useSmartWallets,
} from "@privy-io/react-auth/smart-wallets";
import { useFundWallet } from '@privy-io/react-auth';
import { clearClientAuthData } from "@/app/lib/utils/auth-client";
import { getCsrfHeaders } from "@/app/lib/client/csrf";
import { useUserProfile } from "@/app/hooks/useUserProfile";
import TransactionProvider from "@/components/TransactionProvider";
import { useQueryClient } from "@tanstack/react-query";
import { resetQueryClient } from "@/app/PrivySekaiProvider";
// import { MoonPayProvider, MoonPayBuyWidget } from "@moonpay/moonpay-react";

import dynamic from 'next/dynamic';
import { useWalletState } from "@/app/hooks/useWalletState";
import { useProfileUIState } from "@/app/hooks/useProfileUIState";
import { useUnsponsoredSmartAccount } from "@/app/hooks/useUnsponsoredSmartAccount";
import { getTransactionErrorMessage } from "@/app/lib/errorHelpers";
import { estimateUserOperationFeeWei, formatUserOperationFeeEth } from "@/app/lib/userOpGas";
import { getChain } from "@/app/wagmiConfig";

const MoonPayProvider = dynamic(
  () => import('@moonpay/moonpay-react').then((mod) => mod.MoonPayProvider),
  { ssr: false },
);

const MoonPayBuyWidget = dynamic(
  () => import('@moonpay/moonpay-react').then((mod) => mod.MoonPayBuyWidget),
  { ssr: false },
);

export default function ProfileNav() {
  // Wallet state management using useReducer
  const {
    state: walletState,
    openWalletDialog,
    closeWalletDialog,
    toggleDropdown,
    setTokens,
    setSelectedToken,
    setWithdrawAmount,
    setRecipientAddress,
    startWalletDataFetch,
    successWalletDataFetch,
    errorWalletDataFetch,
    startTransaction,
    successTransaction,
    errorTransaction,
    setCalculatingMax,
  } = useWalletState();

  // UI state management using useReducer
  const {
    state: uiState,
    startLogout,
    successLogout,
    errorLogout,
    setUserDetails,
    successUserFetch,
    successCopy,
    resetCopy,
  } = useProfileUIState();

  // Destructure state for easier access
  const {
    isWalletDialogOpen,
    isDropdownOpen,
    isWalletLoading,
    isWithdrawing,
    isCalculatingMax,
    tokenBalances,
    ethBalance,
    tokens,
    selectedToken,
    withdrawAmount,
    recipientAddress,
  } = walletState;

  const { isLoggingOut, userDetails, isCopied } = uiState;

  const { logout, authenticated } = usePrivy();
  const { openLogin } = useAuthPrompt();
  const router = useRouter();
  const { handleAuthError, isAuthReady } = useTokenManager();
  const { client } = useSmartWallets();
  const { getClient: getUnsponsoredClient } = useUnsponsoredSmartAccount();
  const { user: queryUser, refetch: refetchUser, clearUserData } = useUserProfile();
  const { fundWallet } = useFundWallet();
  const queryClient = useQueryClient();

  const handleBuyCrypto = async () => {
    closeWalletDialog();
    toggleDropdown(false); // Close dropdown when opening buy crypto modal
    if (client?.account?.address) {
      await fundWallet({ address: client.account.address });
    }
  };

  // Add a ref to store timeout IDs for cleanup
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      successCopy();
      toast({
        title: "Address copied to clipboard!",
        duration: 2000,
      });

      // Clear any existing timeout
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }

      // Set new timeout and store reference
      timeoutRef.current = setTimeout(() => {
        resetCopy();
      }, 2000);
    } catch (err) {
      toast({
        title: "Failed to copy address",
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
  }, [setTokens]);

  // Fetch user details from API
  useEffect(() => {
    let isMounted = true;

    const fetchUser = async () => {
      if (!isAuthReady()) return;

      try {
        const response = await fetch("/api/user");

        if (!isMounted) return;

        if (response.status === 401) {
          handleAuthError();
          return;
        }

        if (response.status === 404) {
          // User not found in database - clear user details
          setUserDetails(null);
          return;
        }

        if (!response.ok) {
          throw new Error("Failed to fetch user");
        }

        const userData = await response.json();

        if (!isMounted) return;

        successUserFetch(userData);
      } catch (error) {
        if (isMounted) {
          console.error("Error fetching user details:", error);
        }
      }
    };

    fetchUser();

    return () => {
      isMounted = false;
    };
  }, [isAuthReady, handleAuthError, successUserFetch, setUserDetails]);

  // Refetch user details when profile is updated
  // Sync React Query user data with local state when it updates
  useEffect(() => {
    if (queryUser) {
      setUserDetails(queryUser);
    }
  }, [queryUser, setUserDetails]);

  // Fetch token list from API
  useEffect(() => {
    let isMounted = true;

    async function fetchTokens() {
      if (!isAuthReady()) return;

      try {
        const CACHE_KEY = 'tokens_cache';
        const cached = sessionStorage.getItem(CACHE_KEY);
        if (cached) {
          if (isMounted) setTokens(JSON.parse(cached));
          return;
        }

        const response = await fetch('/api/tokens');

        if (!isMounted) return;

        if (response.status === 401) {
          handleAuthError();
          return;
        }

        if (!response.ok) {
          throw new Error('Failed to fetch tokens');
        }

        const tokenData = await response.json();

        if (!isMounted) return;

        sessionStorage.setItem(CACHE_KEY, JSON.stringify(tokenData));
        setTokens(tokenData);
      } catch (error) {
        if (isMounted) {
          console.error('Error fetching tokens:', error);
          toast({
            description: "Failed to load token information",
            variant: "destructive",
          });
        }
      }
    }
    fetchTokens();

    return () => {
      isMounted = false;
    };
  }, [isAuthReady, handleAuthError, setTokens]);

  useEffect(() => {
    let isMounted = true;

    async function fetchWalletData() {
      try {
        startWalletDataFetch();
        // Fetch ETH balance
        const getEthBalance = await publicClient.getBalance({
          address: client?.account?.address as `0x${string}`,
        });

        if (!isMounted) return;

        const ethBalanceFormatted = formatEther(getEthBalance);

        // Fetch token balances
        const balances: { [key: string]: string } = {};
        for (const token of tokens) {
          try {
            const balance = await publicClient.readContract({
              address: token.address as `0x${string}`,
              abi: erc20Abi,
              functionName: "balanceOf",
              args: [client?.account?.address as `0x${string}`],
            });

            if (!isMounted) return;

            balances[token.symbol] = formatUnits(
              balance as bigint,
              token.decimals ?? 18,
            );
          } catch (error) {
            console.error(`Error fetching ${token.symbol} balance:`, error);
            balances[token.symbol] = "0";
          }
        }

        if (!isMounted) return;

        successWalletDataFetch(ethBalanceFormatted, balances);
      } catch (error) {
        if (isMounted) {
          console.error("Error fetching wallet data:", error);
          errorWalletDataFetch("Failed to fetch wallet data");
        }
      }
    }

    if (client?.account?.address && tokens.length > 0) {
      fetchWalletData();
    }

    return () => {
      isMounted = false;
    };
  }, [client?.account?.address, router, tokens, startWalletDataFetch, successWalletDataFetch, errorWalletDataFetch]);

  const handleLogout = async () => {
    try {
      startLogout();

      // Tear down the server-side session first. The httpOnly privy-token cookie
      // cannot be deleted from the client, so this endpoint must clear it;
      // otherwise the server would keep treating the session as valid until the
      // token expires.
      try {
        await fetch("/api/auth/logout", {
          method: "POST",
          headers: getCsrfHeaders(),
          credentials: "same-origin",
        });
      } catch (logoutError) {
        console.error("Server logout failed:", logoutError);
      }

      // Clear all client-side auth data (cookies, localStorage, sessionStorage)
      clearClientAuthData();

      // Clear React Query cache for user data
      clearUserData();

      // Clear all queries from React Query cache to ensure no stale data
      queryClient.clear();

      // Reset the QueryClient singleton instance for complete cleanup
      resetQueryClient();

      // Call Privy logout
      await logout();
      successLogout();

      // Force a hard redirect to home page to ensure complete cleanup
      window.location.href = "/";
    } catch (error) {
      console.error("Logout failed:", error);
      errorLogout("Failed to logout. Please try again.");
    }
  };

  const copyAddress = async () => {
    if (!client?.account?.address) {
      toast({
        description: "No wallet address available",
        variant: "destructive",
      });
      return;
    }

    try {
      await navigator.clipboard.writeText(client?.account?.address);
      toast({
        description: "Address copied to clipboard",
        variant: "default",
      });
    } catch (error) {
      console.error("Failed to copy address:", error);
      toast({
        description: "Failed to copy address to clipboard",
        variant: "destructive",
      });
    }
  };

  const setMaxAmount = async () => {
    if (selectedToken === "ETH") {
      if (!client?.account?.address) {
        toast({
          description: "Please check your wallet connection and try again.",
          variant: "destructive",
        });
        return;
      }

      setCalculatingMax(true);

      try {
        const walletAddress = client.account.address as `0x${string}`;
        const feeEstimateRecipient = /^0x[a-fA-F0-9]{40}$/.test(recipientAddress)
          ? (recipientAddress as `0x${string}`)
          : walletAddress;

        const unsponsoredClient = await getUnsponsoredClient();
        const [balance, networkFeeWei] = await Promise.all([
          publicClient.getBalance({ address: walletAddress }),
          // Any non-zero value costs the same gas as the final amount.
          estimateUserOperationFeeWei(unsponsoredClient, [
            { to: feeEstimateRecipient, value: 1n },
          ]),
        ]);

        if (balance <= networkFeeWei) {
          toast({
            description: `Your ETH balance does not cover the network fee for a withdrawal (about ${formatUserOperationFeeEth(networkFeeWei)}).`,
            variant: "destructive",
          });
          return;
        }

        setWithdrawAmount(formatEther(balance - networkFeeWei));
      } catch (error) {
        console.error("Error calculating max ETH withdrawal:", error);
        toast({
          description: getTransactionErrorMessage(error),
          variant: "destructive",
        });
      } finally {
        setCalculatingMax(false);
      }
    } else {
      const balance = tokenBalances[selectedToken] || "0";
      setWithdrawAmount(balance);
    }
  };

  const withdrawFundsWithTransaction = async (sendTransaction: any) => {
    if (!client?.account?.address || !withdrawAmount || !selectedToken || !recipientAddress) {
      toast({
        description: "Please fill in all required fields",
        variant: "destructive",
      });
      return;
    }

    startTransaction(selectedToken, withdrawAmount, recipientAddress);

    // Validate the recipient address format
    if (!recipientAddress.match(/^0x[a-fA-F0-9]{40}$/)) {
      toast({
        description: "Please enter a valid Ethereum address",
        variant: "destructive",
      });
      errorTransaction("Invalid recipient address");
      return;
    }

    try {
      // Withdrawals are not gas-sponsored; the wallet pays its own network fee.
      const unsponsoredClient = await getUnsponsoredClient();

      if (selectedToken === "ETH") {
        // Handle ETH withdrawal
        const balance = await publicClient.getBalance({
          address: client?.account?.address as `0x${string}`,
        });

        const amountInWei = parseUnits(withdrawAmount, 18);
        if (amountInWei > balance) {
          toast({
            description: "Insufficient ETH balance",
            variant: "destructive",
          });
          errorTransaction("Insufficient ETH balance");
          return;
        }

        const networkFeeWei = await estimateUserOperationFeeWei(unsponsoredClient, [
          { to: recipientAddress as `0x${string}`, value: 1n },
        ]);
        if (amountInWei + networkFeeWei > balance) {
          const message = `Your ETH balance does not cover this amount plus the network fee (about ${formatUserOperationFeeEth(networkFeeWei)}). Use Max or enter a smaller amount.`;
          toast({
            description: message,
            variant: "destructive",
          });
          errorTransaction(message);
          return;
        }

        // Use the new transaction system for ETH withdrawal
        const result = await sendTransaction(unsponsoredClient, {
          contractAddress: recipientAddress as `0x${string}`,
          contractValue: amountInWei,
          tokenSymbol: "ETH",
          tokenDecimals: 18,
          displayAmount: withdrawAmount, // Show the amount user entered
          description: "Withdrawing ETH",
          network: getChain().name,
          onSuccess: async (txHash: string) => {
            successTransaction();

            // Refresh wallet balances
            const newEthBalance = await publicClient.getBalance({
              address: client?.account?.address as `0x${string}`,
            });
            successWalletDataFetch(formatEther(newEthBalance), tokenBalances);

            toast({
              description: "ETH withdrawal successful",
              variant: "default",
            });
          },
          onError: (error: Error) => {
            console.error("Transaction failed:", error);
            errorTransaction(error.message);
            toast({
              description: error.message,
              variant: "destructive",
            });
          },
        });

        if (!result.success) {
          console.error("ETH withdrawal failed:", result.error);
        }

      } else {
        // Handle token withdrawal
        const tokenBalance = parseFloat(tokenBalances[selectedToken] || "0");
        if (parseFloat(withdrawAmount) > tokenBalance) {
          toast({
            description: "Insufficient balance",
            variant: "destructive",
          });
          errorTransaction("Insufficient token balance");
          return;
        }

        const selectedTokenConfig = tokens.find(token => token.symbol === selectedToken);
        if (!selectedTokenConfig) {
          toast({
            description: "Token configuration not found",
            variant: "destructive",
          });
          errorTransaction("Token configuration not found");
          return;
        }

        const amountInWei = parseUnits(withdrawAmount, selectedTokenConfig.decimals);

        const contractData = encodeFunctionData({
          abi: erc20Abi,
          functionName: "transfer",
          args: [recipientAddress as `0x${string}`, amountInWei],
        });

        const [ethBalanceWei, networkFeeWei] = await Promise.all([
          publicClient.getBalance({
            address: client?.account?.address as `0x${string}`,
          }),
          estimateUserOperationFeeWei(unsponsoredClient, [
            { to: selectedTokenConfig.address as `0x${string}`, data: contractData },
          ]),
        ]);
        if (networkFeeWei > ethBalanceWei) {
          const message = `You need about ${formatUserOperationFeeEth(networkFeeWei)} in your wallet to pay the network fee for this withdrawal.`;
          toast({
            description: message,
            variant: "destructive",
          });
          errorTransaction(message);
          return;
        }

        const result = await sendTransaction(unsponsoredClient, {
          contractAddress: selectedTokenConfig.address as `0x${string}`,
          contractData,
          contractValue: 0n, // No ETH value for token transfers
          tokenSymbol: selectedToken,
          tokenDecimals: selectedTokenConfig.decimals,
          displayAmount: withdrawAmount, // Show the amount user entered
          description: `Withdrawing ${selectedToken}`,
          network: getChain().name,
          onSuccess: async (txHash: string) => {
            successTransaction();

            try {
              const newBalance = await publicClient.readContract({
                address: selectedTokenConfig.address as `0x${string}`,
                abi: erc20Abi,
                functionName: "balanceOf",
                args: [client?.account?.address as `0x${string}`],
              });

              // Update only the specific token balance
              const updatedBalances = {
                ...tokenBalances,
                [selectedToken]: formatUnits(
                  newBalance as bigint,
                  selectedTokenConfig.decimals ?? 18,
                )
              };
              successWalletDataFetch(ethBalance, updatedBalances);
            } catch (error) {
              console.error("Error refreshing token balance:", error);
            }

            toast({
              description: `${selectedToken} withdrawal successful`,
              variant: "default",
            });
          },
          onError: (error: Error) => {
            console.error("Token withdrawal failed:", error);
            errorTransaction(error.message);
            toast({
              description: error.message,
              variant: "destructive",
            });
          },
        });

        if (!result.success) {
          console.error("Token withdrawal failed:", result.error);
        }
      }
    } catch (error) {
      console.error("Withdrawal process failed:", error);
      const message = getTransactionErrorMessage(error);
      errorTransaction(message);
      toast({
        description: message,
        variant: "destructive",
      });
    }
  };

  const handleGetSignature = async (url: string): Promise<string> => {
    if (!isAuthReady()) return '';

    try {
      const response = await fetch(`/api/moonpay/sign-url?url=${encodeURIComponent(url)}`);

      if (response.status === 401) {
        handleAuthError();
        return '';
      }

      if (!response.ok) {
        throw new Error('Failed to sign MoonPay URL');
      }

      const data = await response.json();
      return data.signature;
    } catch (error) {
      console.error('Error getting MoonPay URL signature:', error);
      toast({
        title: "Error",
        description: "Failed to sign MoonPay URL",
        variant: "destructive",
      });
      return '';
    }
  };

  return (
    <>
    <DropdownMenu
      open={isDropdownOpen}
      onOpenChange={(open) => {
        // When logged out, open the login popup instead of the profile menu.
        if (open && !authenticated) {
          openLogin();
          return;
        }
        toggleDropdown(open);
      }}
    >
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="relative h-8 w-8 rounded-full">
          <Avatar className="">
            <AvatarImage
              src={userDetails?.profilePictureUrl || "/assets/default_profile.svg"}
              alt={userDetails?.firstName || "Profile"}
            />
            <AvatarFallback>
              {userDetails?.firstName?.substring(0, 2).toUpperCase() || "LR"}
            </AvatarFallback>
          </Avatar>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-56" align="end" forceMount>
        <DropdownMenuItem asChild>
          <Link href="/profile" className="cursor-pointer">
            <UserIcon className="mr-2 h-4 w-4" />
            <span>Profile</span>
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem>
          <Link
            href="/profile/edit"
            passHref
            className="relative flex cursor-default select-none items-center rounded-sm text-sm outline-none transition-colors focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50"
          >
            <Settings className="mr-2 h-4 w-4" />
            <span>Account Settings</span>
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem>
          <Link
            href="/profile/alerts"
            passHref
            className="relative flex cursor-default select-none items-center rounded-sm text-sm outline-none transition-colors focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50"
          >
            <AlertCircle className="mr-2 h-4 w-4" />
            <span>Alerts</span>
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/profile/transactions" className="cursor-pointer">
            <CreditCard className="mr-2 h-4 w-4" />
            <span>My transactions</span>
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/profile/saved" className="cursor-pointer">
            <Bookmark className="mr-2 h-4 w-4" />
            <span>Saved Items</span>
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={() => {
            openWalletDialog();
            toggleDropdown(false);
          }}
        >
          <CreditCard className="mr-2 h-4 w-4" />
          <span>My Wallet</span>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/legal" className="cursor-pointer">
            <FileText className="mr-2 h-4 w-4" />
            <span>Terms &amp; Policies</span>
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="cursor-pointer"
          onClick={handleLogout}
          disabled={isLoggingOut}
        >
          <LogOut className="mr-2 h-4 w-4" />
          <span>{isLoggingOut ? "Logging out..." : "Log out"}</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>

    {/* Wallet Dialog - Moved outside DropdownMenu */}
    <Dialog open={isWalletDialogOpen} onOpenChange={(open) => open ? openWalletDialog() : closeWalletDialog()}>
      <DialogContent className="sm:max-w-[600px] max-h-[80vh] overflow-hidden flex flex-col">
        <DialogHeader className="flex-shrink-0">
          <DialogTitle className="text-xl font-semibold">My Wallet</DialogTitle>
        </DialogHeader>
              {isWalletLoading ? (
                <div className="flex flex-col items-center justify-center space-y-4 py-12">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                  <p className="text-sm text-muted-foreground">Loading wallet details...</p>
                </div>
              ) : (
                <ScrollArea className="h-[60vh] pr-4">
                  <div className="space-y-6 pb-4">
                  {/* Balance Card Section */}
                  <Card className="bg-slate-50 dark:bg-slate-900 border-0 shadow-sm">
                    <CardContent className="p-4">
                      <h3 className="text-sm font-medium text-muted-foreground mb-2">Your Balance</h3>
                      <div className="space-y-2">
                        <div className="mt-1 text-2xl font-bold">
                          {ethBalance.slice(0, 10) || "0"} <span className="text-primary">ETH</span>
                        </div>
                        {tokens.map(token => (
                          <div key={token.id} className="flex items-center justify-between py-1 border-t border-slate-200 dark:border-slate-800">
                            <span className="text-sm font-medium">{token.symbol}</span>
                            <span className="font-semibold">{Number(tokenBalances[token.symbol] || "0").toFixed(3)}</span>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>

                  {/* Wallet Address Section */}
                  <div className="space-y-2">
                    <Label className="text-sm font-medium text-muted-foreground">Smart Account Wallet Address</Label>
                    <div className="mt-1 flex items-center gap-2 w-full bg-slate-100 dark:bg-slate-800 rounded-md p-1">
                      <code className="rounded px-2 py-1 text-sm flex-1 truncate break-all text-primary">
                        {client?.account?.address}
                      </code>
                      <Button
                        variant="outline"
                        size="icon"
                        onClick={() => copyToClipboard(client?.account?.address || '')}
                        className="h-8 w-8 bg-white dark:bg-slate-700"
                      >
                        <Copy className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  {/* Withdraw Funds Section */}
                  <Card className="border border-slate-200 dark:border-slate-700">
                    <CardContent className="p-4 pt-4">
                      <h3 className="font-medium mb-4">Withdraw Funds</h3>

                      <div className="space-y-4">
                        <div className="w-full">
                          <Label htmlFor="recipient-address" className="text-sm">Recipient Wallet Address</Label>
                          <Input
                            id="recipient-address"
                            type="text"
                            placeholder="Enter wallet address (0x...)"
                            value={recipientAddress}
                            onChange={(e) => setRecipientAddress(e.target.value.replace(/\s/g, ''))}
                            className="mt-1 w-full"
                          />
                        </div>

                        <div className="flex items-start space-x-4">
                          <div className="w-2/3">
                            <Label htmlFor="withdraw-amount" className="text-sm">Amount</Label>
                            <div className="flex gap-2 mt-1">
                              <Input
                                id="withdraw-amount"
                                type="number"
                                placeholder="Enter amount"
                                value={withdrawAmount}
                                onChange={(e) => setWithdrawAmount(e.target.value)}
                                min="0"
                                step="0.01"
                                className="flex-1"
                              />
                              <Button
                                type="button"
                                variant="outline"
                                onClick={setMaxAmount}
                                disabled={isCalculatingMax}
                                className="h-10 px-3 text-sm"
                              >
                                {isCalculatingMax ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  "Max"
                                )}
                              </Button>
                            </div>
                          </div>

                          <div className="w-1/3">
                            <Label htmlFor="token-select" className="text-sm">Token</Label>
                            <Select
                              value={selectedToken}
                              onValueChange={setSelectedToken}
                            >
                              <SelectTrigger id="token-select" className="mt-1 w-full">
                                <SelectValue placeholder="Token" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem key="ETH" value="ETH">
                                  ETH
                                </SelectItem>
                                {tokens.map(token => (
                                  <SelectItem key={token.id} value={token.symbol}>
                                    {token.symbol}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        </div>

                        <TransactionProvider>
                          {(sendTransaction) => (
                            <Button
                              className="w-full mt-2"
                              variant="default"
                              onClick={() => withdrawFundsWithTransaction(sendTransaction)}
                              disabled={isWithdrawing}
                            >
                              {isWithdrawing ? (
                                <>
                                  <Loader2 className="animate-spin mr-2 h-4 w-4" />
                                  Processing...
                                </>
                              ) : (
                                "Withdraw Funds"
                              )}
                            </Button>
                          )}
                        </TransactionProvider>
                      </div>
                    </CardContent>
                  </Card>

                  {/* MoonPay Buy Crypto Section */}
                  <Card className="border border-slate-200 dark:border-slate-700">
                    <CardContent className="p-4 pt-4">
                      <h3 className="font-medium mb-4">Buy Crypto with MoonPay</h3>
                      <p className="text-sm text-muted-foreground mb-4">
                        Easily purchase crypto with your credit card or bank account.
                      </p>

                      <Button
                        className="w-full"
                        variant="default"
                        onClick={handleBuyCrypto}
                      >
                        <DollarSign className="h-4 w-4 mr-2" />
                        Buy Crypto
                      </Button>
                      {/*
                      <MoonPayProvider apiKey={process.env.NEXT_PUBLIC_MOONPAY_API_KEY || ''} debug>
                        <MoonPayBuyWidget
                          variant="overlay"
                          baseCurrencyCode="usd"
                          baseCurrencyAmount="100"
                          defaultCurrencyCode="eth"
                          walletAddress={client?.account?.address as `0x${string}`}
                          visible={isMoonPayVisible}
                          onUrlSignatureRequested={handleGetSignature}
                          onClose={async () => {
                            setIsMoonPayVisible(false);
                            setIsWalletDialogOpen(true); // Reopen wallet dialog
                            return Promise.resolve();
                          }}
                        />
                      </MoonPayProvider>
                      */}
                    </CardContent>
                  </Card>
                  </div>
                </ScrollArea>
        )}
      </DialogContent>
    </Dialog>
    {/* </MoonPayProvider> */}
    </>
  );
}
