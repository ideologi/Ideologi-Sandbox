"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { encodeFunctionData, erc20Abi, parseEventLogs } from "viem";
import { publicClient } from "@/app/lib/client";
import { hlAddress } from "@/app/lib/constants";
import { ENTRY_POINT_ABI, ENTRY_POINT_ADDRESS } from "@/app/lib/contract";
import { getTransactionErrorMessage } from "@/app/lib/errorHelpers";
import {
  estimateUserOperationFeeWei,
  formatUserOperationFeeEth,
  type UserOperationFeeClient,
} from "@/app/lib/userOpGas";
import { getChain } from "../wagmiConfig";

export type TransactionStep = "approve" | "send";

export type TransactionDetails = {
  amount: string;
  amountFiat?: string;
  tokenSymbol: string;
  spender: string;
  tokenAddress: string;
  network: string;
  estimatedFee: string;
  wallet: string;
  agencyFee?: string;
  platformFee?: string;
  gasFee?: string;
  additionalParticipantFee?: string;
  total?: string;
  currency?: string;
  contribution?: string;
  contributionFee?: string;
  rewardAmount?: string;
  hyperlogueType?: string;
};

export type TransactionConfig = {
  // For token approval
  tokenAddress?: `0x${string}`;
  tokenAmount?: bigint;
  tokenSymbol?: string;
  tokenDecimals?: number;

  // For contract interaction
  contractAddress: `0x${string}`;
  contractData?: `0x${string}`;
  contractValue?: bigint;

  // Display details
  hyperlogueType?: string;
  description?: string;
  network?: string;
  displayAmount?: string;
  contribution?: string;
  contributionFee?: string;
  platformFee?: string;
  agencyFee?: string;
  rewardAmount?: string;
  additionalParticipantFee?: string;
  total?: string;
  currency?: string;

  // Callbacks
  onSuccess?: (result: any) => void;
  onError?: (error: Error) => void;
};

export type TransactionResult = {
  success: boolean;
  txHash?: string;
  error?: Error;
};

type SmartWalletCall = {
  to: `0x${string}`;
  value?: bigint;
  data?: `0x${string}`;
};

export type TransactionWalletClient = UserOperationFeeClient & {
  sendTransaction: (parameters: { calls: SmartWalletCall[] }) => Promise<`0x${string}`>;
};

export const useTransaction = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentStep, setCurrentStep] = useState<TransactionStep>("send");
  const [details, setDetails] = useState<TransactionDetails>({
    amount: "",
    tokenSymbol: "",
    spender: "",
    tokenAddress: "",
    network: getChain().name,
    estimatedFee: "",
    wallet: "",
    gasFee: "0",
  });

  const configRef = useRef<TransactionConfig | null>(null);
  const walletClientRef = useRef<TransactionWalletClient | null>(null);
  const callsRef = useRef<SmartWalletCall[]>([]);
  const promiseRef = useRef<{
    resolve: (value: TransactionResult) => void;
    reject: (reason?: any) => void;
  } | null>(null);
  const isMountedRef = useRef(true);

  // Cleanup function to reset all state consistently
  const resetState = useCallback(() => {
    configRef.current = null;
    walletClientRef.current = null;
    callsRef.current = [];
    promiseRef.current = null;
    setIsModalOpen(false);
    setCurrentStep("send");
    setDetails({
      amount: "",
      tokenSymbol: "",
      spender: "",
      tokenAddress: "",
      network: getChain().name,
      estimatedFee: "",
      wallet: "",
      gasFee: "0",
    });
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      resetState(); // Add this to clear all refs and state
    };
  }, []); // resetState is stable due to useCallback with no dependencies

  const checkTokenAllowance = async (
    walletAddress: string,
    tokenAddress: string,
    amount: bigint,
  ) => {
    try {
      const allowance = await publicClient.readContract({
        address: tokenAddress as `0x${string}`,
        abi: erc20Abi,
        functionName: "allowance",
        args: [walletAddress as `0x${string}`, hlAddress as `0x${string}`],
      });

      const balance = await publicClient.readContract({
        address: tokenAddress as `0x${string}`,
        abi: erc20Abi,
        functionName: "balanceOf",
        args: [walletAddress as `0x${string}`],
      });

      return {
        hasAllowance: (allowance as bigint) >= amount,
        hasBalance: (balance as bigint) >= amount,
        currentAllowance: allowance as bigint,
        currentBalance: balance as bigint,
      };
    } catch (error) {
      console.error("Failed to check token allowance and balance", error);
      throw error;
    }
  };

  const handleSend = async () => {
    const config = configRef.current;
    const walletClient = walletClientRef.current;

    if (!config || !walletClient || callsRef.current.length === 0) {
      throw new Error("Missing send configuration");
    }

    const txHash = await walletClient.sendTransaction({
      calls: callsRef.current,
    });

    const receipt = await publicClient.waitForTransactionReceipt({
      hash: txHash as `0x${string}`,
    });

    const smartWalletAddress = walletClient.account?.address?.toLowerCase();
    if (!smartWalletAddress) {
      throw new Error("Unable to verify the smart wallet transaction.");
    }

    const entryPointLogs = parseEventLogs({
      abi: ENTRY_POINT_ABI,
      logs: receipt.logs.filter(
        (log) => log.address.toLowerCase() === ENTRY_POINT_ADDRESS.toLowerCase(),
      ),
      strict: false,
    });

    const operationRevert = entryPointLogs.find(
      (log) =>
        log.eventName === "UserOperationRevertReason" &&
        log.args.sender?.toLowerCase() === smartWalletAddress,
    );

    if (operationRevert) {
      const revertReason =
        "revertReason" in operationRevert.args
          ? operationRevert.args.revertReason
          : undefined;
      throw new Error(
        `Smart wallet operation reverted${revertReason ? `: ${revertReason}` : "."}`,
      );
    }

    const successfulOperation = entryPointLogs.find(
      (log) =>
        log.eventName === "UserOperationEvent" &&
        log.args.sender?.toLowerCase() === smartWalletAddress &&
        log.args.success === true,
    );

    if (!successfulOperation) {
      throw new Error("Smart wallet operation could not be verified as successful.");
    }

    // Resolve the promise with success and txHash
    if (promiseRef.current) {
      promiseRef.current.resolve({ success: true, txHash });
    }

    // Call success callback if provided
    const successCallback = config?.onSuccess;

    // Reset state consistently
    resetState();

    if (successCallback) {
      successCallback(txHash);
    }

    return txHash;
  };

  // Kept for the existing modal interface; batched transactions always use handleSend.
  const handleApprove = handleSend;

  const handleError = useCallback((error: Error) => {
    // Parse the error to get a user-friendly message
    const userFriendlyMessage = getTransactionErrorMessage(error);
    const enhancedError = new Error(userFriendlyMessage);
    enhancedError.cause = error; // Preserve original error for debugging

    if (promiseRef.current) {
      promiseRef.current.resolve({ success: false, error: enhancedError });
    }

    // Store error callback before resetting state
    const errorCallback = configRef.current?.onError;

    // Reset state consistently
    resetState();

    // Call error callback if provided
    if (errorCallback) {
      errorCallback(enhancedError);
    }
  }, [resetState]);

  const sendTransaction = useCallback(
    async (
      walletClient: TransactionWalletClient,
      config: TransactionConfig,
    ): Promise<TransactionResult> => {
      return new Promise(async (resolve, reject) => {
        try {
          // Store references
          configRef.current = config;
          walletClientRef.current = walletClient;
          promiseRef.current = { resolve, reject };

          const calls: SmartWalletCall[] = [];

          // Check if the Hyperlogue contract approval should be batched.
          if (
            config.tokenAddress &&
            config.tokenAmount &&
            walletClient.account?.address
          ) {
            const { hasAllowance, hasBalance } = await checkTokenAllowance(
              walletClient.account.address,
              config.tokenAddress,
              config.tokenAmount,
            );

            if (!hasBalance) {
              const error = new Error(
                `Insufficient ${config.tokenSymbol || "token"} balance`,
              );
              handleError(error);
              return;
            }

            if (!hasAllowance) {
              calls.push({
                to: config.tokenAddress,
                data: encodeFunctionData({
                  abi: erc20Abi,
                  functionName: "approve",
                  args: [hlAddress as `0x${string}`, config.tokenAmount],
                }),
              });
            }
          }

          calls.push({
            to: config.contractAddress,
            value: config.contractValue || 0n,
            data: config.contractData,
          });
          callsRef.current = calls;

          setCurrentStep("send");

          // For contract calls, determine the amount and token to display
          let displayAmount = config.displayAmount || "";
          let displayToken = config.tokenSymbol ?? "ETH";

          // A failed quote drops the fee row rather than blocking the modal.
          let estimatedFeeDisplay = "";
          try {
            const networkFeeWei = await estimateUserOperationFeeWei(
              walletClient,
              calls,
            );
            estimatedFeeDisplay = formatUserOperationFeeEth(networkFeeWei);
          } catch (error) {
            console.error("Failed to estimate the network fee", error);
          }

          // For unfunded HLs, don't show any base amount since displayAmount is undefined
          // The platform fee will be shown separately

          setDetails({
            amount: displayAmount,
            tokenSymbol: displayToken,
            // Spender should be the contract that will receive the transaction
            spender: config.contractAddress || "",
            // Token address should be the address of the token being used (if provided)
            tokenAddress: config.tokenAddress || config.contractAddress || "",
            network: config.network ?? getChain().name,
            estimatedFee: estimatedFeeDisplay,
            wallet: walletClient.account?.address || "",
            agencyFee: config.agencyFee || "",
            platformFee: config.platformFee || "",
            contribution: config.contribution || "",
            contributionFee: config.contributionFee || "",
            rewardAmount: config.rewardAmount || "",
            additionalParticipantFee: config.additionalParticipantFee || "",
            gasFee: "0",
            total: config.total || displayAmount,
            currency: displayToken,
            hyperlogueType: config.hyperlogueType,
          });
          setIsModalOpen(true);
        } catch (error) {
          handleError(error as Error);
        }
      });
    },
    [handleError],
  );

  const closeModal = useCallback(() => {
    const cancellationError = new Error("Transaction cancelled by user");

    if (promiseRef.current) {
      promiseRef.current.resolve({
        success: false,
        error: cancellationError,
      });
    }

    // Store error callback before resetting state
    const errorCallback = configRef.current?.onError;

    // Reset state consistently
    resetState();

    // Call error callback when modal is cancelled
    if (errorCallback) {
      errorCallback(cancellationError);
    }
  }, [resetState]);

  return {
    // State
    isModalOpen,
    currentStep,
    details,

    // Actions
    sendTransaction,
    handleApprove,
    handleSend,
    handleError,
    closeModal,
  };
};
