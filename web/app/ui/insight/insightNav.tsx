"use client";

import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Loader2, PlusIcon } from "lucide-react";
import { HyperlogueCategory } from "@/app/lib/constants";
import { publicClient } from "@/app/lib/client";
import { HyperLogue_ABI, HyperLogue_ADDRESS } from "@/app/lib/contract";
import { useEffect, useState } from "react";
import { User } from "@/app/lib/types/user";
import { toast } from "@/components/ui/use-toast";
import { useRouter } from "next/navigation";
import { useSmartWallets } from "@privy-io/react-auth/smart-wallets";
import { useUnsponsoredSmartAccount } from "@/app/hooks/useUnsponsoredSmartAccount";
import { isInsufficientEthError } from "@/app/lib/errorHelpers";
import { showInsufficientEthError } from "@/components/ui/insufficient-eth-dialog";
import { encodeFunctionData, formatUnits, erc20Abi, zeroAddress } from "viem";
import TransactionProvider from "@/components/TransactionProvider";
import { HyperlogueType } from "@/db/schema";
import { getCsrfHeaders } from "@/app/lib/client/csrf";

const HyperlogueStageNav = ({ title, hyperlogue, user, submissionId, claimOnly = false, postRootOnly = false, showInsightMatches = false }: {
    title: string,
    hyperlogue: HyperlogueType,
    user: User | null,
    submissionId?: string | null,
    claimOnly?: boolean,
    postRootOnly?: boolean,
    showInsightMatches?: boolean
}) => {
    // const { wallets, ready } = useWallets();
    const [isClaim, setIsClaim] = useState<boolean>(false);
    const [canPerformAction, setCanPerformAction] = useState<boolean>(false);
    const [hasSubmission, setHasSubmission] = useState<boolean>(false);
    const [isPayoutRootPosted, setIsPayoutRootPosted] = useState<boolean>(false);
    const [alreadyClaimed, setAlreadyClaimed] = useState<boolean>(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [tokenRedemptionStatus, setTokenRedemptionStatus] = useState<{
        isTokenExchange: boolean;
        canClaim: boolean;
        redemptionDate?: Date;
    }>({ isTokenExchange: false, canClaim: true });
    const { client } = useSmartWallets();
    const { getClient: getWalletClient } = useUnsponsoredSmartAccount();
    const router = useRouter();

    useEffect(() => {
        const checkUserRole = async () => {
            // Set payout root status
            setIsPayoutRootPosted(hyperlogue.isPayoutRootPosted || false);

            // Check if user has a submission in this hyperlogue (for all users including creator)
            let userHasSubmission = false;
            let submissionClaimed = false;
            try {
                const response = await fetch(`/api/submissions/check?hyperlogueId=${hyperlogue.id}`);
                const data = await response.json();
                userHasSubmission = data.hasSubmission;
                submissionClaimed = data.claimStatus === "CLAIMED";
                setHasSubmission(userHasSubmission);
                setAlreadyClaimed(submissionClaimed);
            } catch (error) {
                console.error("Error checking submissions:", error);
                setHasSubmission(false);
                setAlreadyClaimed(false);
                userHasSubmission = false;
                submissionClaimed = false;
            }

            // If in postRootOnly mode, only show post payout root button for creator and only in EVALUATION_COMPLETE status
            if (postRootOnly) {
                // Only show button for the creator
                if (hyperlogue.user.privyId === user?.privyId) {
                    // Allow posting results in EVALUATION_COMPLETE or COMPLETED stage if payout root is not already posted
                    if ((hyperlogue.status === "EVALUATION_COMPLETE" || hyperlogue.status === "COMPLETED") && !hyperlogue.isPayoutRootPosted) {
                        setCanPerformAction(true);
                        setIsClaim(false);
                    } else {
                        setCanPerformAction(false);
                    }
                } else {
                    // Not the creator, don't show button
                    setCanPerformAction(false);
                }
                return;
            }

            // If in claimOnly mode, only show claim option
            if (claimOnly) {
                setIsClaim(true);
                // User must have a submission AND payout root must be posted AND not already claimed
                if (userHasSubmission && hyperlogue.isPayoutRootPosted && !submissionClaimed) {
                    setCanPerformAction(true);
                }
                // If already claimed, button should be disabled but visible
                else if (userHasSubmission && hyperlogue.isPayoutRootPosted && submissionClaimed) {
                    setCanPerformAction(false);
                }
                else {
                    setCanPerformAction(false);
                }
                return;
            }

            // For creator of the hyperlogue
            if (hyperlogue.user.privyId === user?.privyId) {
                if ((hyperlogue.status === "EVALUATION_COMPLETE" || hyperlogue.status === "COMPLETED") && !hyperlogue.isPayoutRootPosted) {
                    setCanPerformAction(true);
                    setIsClaim(false);
                }
                // Creator can claim rewards if payout root is posted and they have a submission that's not already claimed
                else if (hyperlogue.isPayoutRootPosted && userHasSubmission && !submissionClaimed) {
                    // Check if token redemption date has passed for token exchange hyperlogues
                    const isTokenExchange = hyperlogue.hyperlogueType === "token_exchange";
                    const currentTime = Math.floor(Date.now() / 1000);
                    let canClaimBasedOnTime = true;
                    let redemptionDate: Date | undefined;

                    if (isTokenExchange && hyperlogue.tokenRedemptionDate) {
                        redemptionDate = new Date(hyperlogue.tokenRedemptionDate);
                        const redemptionTimestamp = Math.floor(redemptionDate.getTime() / 1000);
                        canClaimBasedOnTime = currentTime >= redemptionTimestamp;

                        if (!canClaimBasedOnTime) {
                            toast({
                                title: "Token Redemption Not Available",
                                description: `Token exchange rewards can only be claimed after ${redemptionDate.toLocaleString()}`,
                                variant: "destructive"
                            });
                        }
                    }

                    setTokenRedemptionStatus({
                        isTokenExchange,
                        canClaim: canClaimBasedOnTime,
                        redemptionDate
                    });
                    setCanPerformAction(canClaimBasedOnTime);
                    setIsClaim(true);
                }
                // If already claimed, button should be disabled but visible
                else if (hyperlogue.isPayoutRootPosted && userHasSubmission && submissionClaimed) {
                    setCanPerformAction(false);
                    setIsClaim(true);
                }
                else if (hyperlogue.isPayoutRootPosted) {
                    toast({
                        title: "Error",
                        description: "Payout root has already been posted",
                        variant: "destructive"
                    });
                    setCanPerformAction(false);
                } else {
                    toast({
                        title: "Error",
                        description: "Payout root can only be posted when evaluation is complete",
                        variant: "destructive"
                    });
                    setCanPerformAction(false);
                }
            }
            // For participants
            else {
                setIsClaim(true);

                // Check if token redemption date has passed for token exchange hyperlogues
                const isTokenExchange = hyperlogue.hyperlogueType === "token_exchange";
                const currentTime = Math.floor(Date.now() / 1000);
                let canClaimBasedOnTime = true;
                let redemptionDate: Date | undefined;

                if (isTokenExchange && hyperlogue.tokenRedemptionDate) {
                    redemptionDate = new Date(hyperlogue.tokenRedemptionDate);
                    const redemptionTimestamp = Math.floor(redemptionDate.getTime() / 1000);
                    canClaimBasedOnTime = currentTime >= redemptionTimestamp;

                    if (!canClaimBasedOnTime) {
                        toast({
                            title: "Token Redemption Not Available",
                            description: `Token exchange rewards can only be claimed after ${redemptionDate.toLocaleString()}`,
                            variant: "destructive"
                        });
                    }
                }

                setTokenRedemptionStatus({
                    isTokenExchange,
                    canClaim: canClaimBasedOnTime,
                    redemptionDate
                });

                // User must have a submission AND payout root must be posted AND not already claimed AND (for token exchange) redemption time must have passed
                if (userHasSubmission && hyperlogue.isPayoutRootPosted && !submissionClaimed && canClaimBasedOnTime) {
                    setCanPerformAction(true);
                }
                // If already claimed, button should be disabled but visible
                else if (userHasSubmission && hyperlogue.isPayoutRootPosted && submissionClaimed) {
                    setCanPerformAction(false);
                }
                else if (!userHasSubmission) {
                    toast({
                        title: "Error",
                        description: "Only users with submissions can claim rewards",
                        variant: "destructive"
                    });
                    setCanPerformAction(false);
                } else if (!hyperlogue.isPayoutRootPosted) {
                    toast({
                        title: "Error",
                        description: "Rewards can only be claimed after payout root is posted",
                        variant: "destructive"
                    });
                    setCanPerformAction(false);
                } else if (isTokenExchange && !canClaimBasedOnTime) {
                    // This case is already handled above with the toast, just disable the button
                    setCanPerformAction(false);
                }
            }
        };

        if (user?.privyId) {
            checkUserRole();
        }
    }, [hyperlogue.user.privyId, hyperlogue.status, hyperlogue.id, hyperlogue.isPayoutRootPosted, user?.privyId, claimOnly, postRootOnly]);

    const handlePostPayoutRootWithTransaction = async (sendTransaction: any) => {
        if (!client) {
            throw new Error("Smart wallet client not initialized");
        }

        setIsSubmitting(true);

        // Verify status before proceeding
        if (hyperlogue.status !== "EVALUATION_COMPLETE" && hyperlogue.status !== "COMPLETED") {
            toast({
                title: "Error",
                description: "Payout root can only be posted when evaluation is complete or in completed stage",
                variant: "destructive"
            });
            setIsSubmitting(false);
            return;
        }

        if (hyperlogue.isPayoutRootPosted) {
            toast({
                title: "Error",
                description: "Payout root has already been posted",
                variant: "destructive"
            });
            setIsSubmitting(false);
            return;
        }

        try {
            const signatureResponse = await fetch('/api/insight/signature', {
                method: 'POST',
                headers: {
                    ...getCsrfHeaders(),
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    id: hyperlogue.id,
                }),
            });

            if (!signatureResponse.ok) {
                toast({
                    title: "Error",
                    description: "Failed to get signature",
                    variant: "destructive"
                });
                setIsSubmitting(false);
                return;
            }

            const { signature, merkleRoot } = await signatureResponse.json();

            if (!merkleRoot) {
                toast({
                    title: "Error",
                    description: "Invalid data or missing merkle root",
                    variant: "destructive"
                });
                setIsSubmitting(false);
                return;
            }

            const isFreeHyperlogue = hyperlogue.hyperlogueType === HyperlogueCategory.FREE;

            if (isFreeHyperlogue) {
                // Free HLs: skip on-chain tx, directly update DB
                try {
                    const response = await fetch('/api/hyperlogue/updatePayoutRoot', {
                        method: 'POST',
                        headers: {
                            ...getCsrfHeaders(),
                            'Content-Type': 'application/json',
                        },
                        body: JSON.stringify({
                            hyperlogueId: hyperlogue.id,
                            merkleRoot: merkleRoot
                        }),
                    });

                    const data = await response.json();
                    if (data.success) {
                        setIsPayoutRootPosted(true);
                        setIsClaim(false);
                        setCanPerformAction(true);
                        toast({
                            title: "Success",
                            description: "Results have been posted successfully"
                        });
                    } else {
                        console.error("Failed to update payout root status:", data.error);
                        toast({
                            title: "Error",
                            description: "Failed to post results. Please try again.",
                            variant: "destructive"
                        });
                    }
                } catch (error) {
                    console.error("Error updating payout root status:", error);
                    toast({
                        title: "Error",
                        description: "An error occurred while posting results",
                        variant: "destructive"
                    });
                }
                setIsSubmitting(false);
                return;
            }

            // Funded/token exchange HLs: full on-chain transaction
            const contractData = encodeFunctionData({
                abi: HyperLogue_ABI,
                functionName: "postPayoutRoot",
                args: [hyperlogue.id, merkleRoot as `0x${string}`, signature],
            });

            const walletClient = await getWalletClient();

            const result = await sendTransaction(walletClient, {
                contractAddress: HyperLogue_ADDRESS as `0x${string}`,
                contractData,
                description: "Posting payout root",
                displayAmount: "",
                onSuccess: async (txHash: string) => {
                    try {
                        const response = await fetch('/api/hyperlogue/updatePayoutRoot', {
                            method: 'POST',
                            headers: {
                                ...getCsrfHeaders(),
                                'Content-Type': 'application/json',
                            },
                            body: JSON.stringify({
                                hyperlogueId: hyperlogue.id,
                                txHash: txHash,
                                merkleRoot: merkleRoot
                            }),
                        });

                        const data = await response.json();
                        if (data.success) {
                            setIsPayoutRootPosted(true);
                            if (hasSubmission && !alreadyClaimed) {
                                setIsClaim(true);
                                setCanPerformAction(true);
                            } else {
                                setIsClaim(false);
                                setCanPerformAction(true);
                            }
                            toast({
                                title: "Success",
                                description: "Payout root has been successfully posted"
                            });
                        } else {
                            console.error("Failed to update payout root status:", data.error);
                            toast({
                                title: "Warning",
                                description: "Transaction successful but database update failed. Please contact support.",
                                variant: "destructive"
                            });
                        }
                    } catch (error) {
                        console.error("Error updating payout root status:", error);
                        toast({
                            title: "Warning",
                            description: "Transaction successful but database update failed. Please contact support.",
                            variant: "destructive"
                        });
                    }
                    setIsSubmitting(false);
                },
                onError: (error: Error) => {
                    console.error("Error posting payout root:", error);
                    if (isInsufficientEthError(error)) {
                        showInsufficientEthError();
                    } else {
                        toast({
                            title: "Error",
                            description: "Error posting payout root",
                            variant: "destructive"
                        });
                    }
                    setIsSubmitting(false);
                },
            });

            if (!result.success) {
                console.error("Transaction failed:", result.error);
                setIsSubmitting(false);
            }

        } catch (error) {
            console.error("Error in post payout root process:", error);
            toast({
                title: "Error",
                description: "An error occurred while posting payout root",
                variant: "destructive"
            });
            setIsSubmitting(false);
        }
    }

    const handleClaimRewardsWithTransaction = async (sendTransaction: any) => {
        if (!client) {
            throw new Error("Smart wallet client not initialized");
        }

        // Check token redemption date for token exchange hyperlogues BEFORE proceeding
        const isTokenExchange = hyperlogue.hyperlogueType === "token_exchange";
        if (isTokenExchange && hyperlogue.tokenRedemptionDate) {
            const currentTime = Math.floor(Date.now() / 1000);
            const redemptionTimestamp = Math.floor(new Date(hyperlogue.tokenRedemptionDate).getTime() / 1000);

            if (currentTime < redemptionTimestamp) {
                const redemptionDate = new Date(hyperlogue.tokenRedemptionDate);
                toast({
                    title: "Token Redemption Not Available",
                    description: `Token exchange rewards can only be claimed after ${redemptionDate.toLocaleString()}`,
                    variant: "destructive"
                });
                setIsSubmitting(false);
                return;
            }
        }

        toast({
            title: "Claiming rewards",
            description: "Processing rewards..."
        });
        setIsSubmitting(true);

        // Verify user has a submission before proceeding
        if (!hasSubmission) {
            toast({
                title: "Error",
                description: "Only users with submissions can claim rewards",
                variant: "destructive"
            });
            setIsSubmitting(false);
            return;
        }

        // Verify payout root is posted
        if (!isPayoutRootPosted) {
            toast({
                title: "Error",
                description: "Rewards can only be claimed after payout root is posted",
                variant: "destructive"
            });
            setIsSubmitting(false);
            return;
        }

        try {
            const hlDetails = (await publicClient.readContract({
                address: HyperLogue_ADDRESS as `0x${string}`,
                abi: HyperLogue_ABI,
                functionName: "getHyperlogue",
                args: [hyperlogue.id as string],
            }))

            if (Number(hlDetails.payoutAmount || 0) === 0) {
                toast({
                    title: "Error",
                    description: "Claim is not available for zero-dollar hyperlogues, Nothing to claim!",
                    variant: "destructive"
                });
                setIsSubmitting(false);
                return;
            }

            // Get token decimals and symbol for the reward token
            // For token exchange hyperlogues, participants receive rewards in participationToken
            // For other hyperlogues, they receive rewards in payoutToken
            let tokenDecimals = 6; // Default to 6 as fallback
            let tokenSymbol = "USDC"; // Default symbol
            let rewardTokenAddress = hlDetails.payoutToken; // Default to payout token

            // For token exchange hyperlogues, use participationToken for participant rewards
            if (isTokenExchange && hyperlogue.participationToken) {
                rewardTokenAddress = hyperlogue.participationToken as `0x${string}`;
                // Use stored token details if available from database
                if (hyperlogue.participationTokenDecimals) {
                    tokenDecimals = hyperlogue.participationTokenDecimals;
                }
                if (hyperlogue.participationTokenSymbol) {
                    tokenSymbol = hyperlogue.participationTokenSymbol;
                }
            }

            try {
                if (rewardTokenAddress && rewardTokenAddress !== zeroAddress) {
                    // Only fetch from blockchain if we don't have stored details
                    if (!hyperlogue.participationTokenDecimals || !hyperlogue.participationTokenSymbol || !isTokenExchange) {
                        // Use multicall to fetch both decimals and symbol in a single call
                        const tokenContract = {
                            address: rewardTokenAddress as `0x${string}`,
                            abi: erc20Abi
                        } as const;

                        const results = await publicClient.multicall({
                            contracts: [
                                {
                                    ...tokenContract,
                                    functionName: 'decimals',
                                },
                                {
                                    ...tokenContract,
                                    functionName: 'symbol',
                                }
                            ]
                        });

                        // Extract results
                        if (results[0].status === 'success') {
                            tokenDecimals = Number(results[0].result);
                        }
                        if (results[1].status === 'success') {
                            tokenSymbol = results[1].result as string;
                        }
                    }

                }
            } catch (error) {
                console.error("Error fetching token details:", error);
                // Continue with default values
            }

            const rewardData = await fetch('/api/insight/rewards', {
                method: 'POST',
                headers: {
                    ...getCsrfHeaders(),
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    hyperlogueId: hyperlogue.id,
                }),
            });

            if (!rewardData.ok) {
                toast({
                    title: "Error",
                    description: "Failed to get rewards",
                    variant: "destructive"
                });
                setIsSubmitting(false);
                return;
            }

            const data = await rewardData.json();

            // Use the merkle root from the calculateUserReward function
            const merkleRoot = data.merkleRoot;

            if (!merkleRoot) {
                toast({
                    title: "Error",
                    description: "Merkle root not found for this hyperlogue",
                    variant: "destructive"
                });
                setIsSubmitting(false);
                return;
            }

            // Prepare contract data
            const contractData = encodeFunctionData({
                abi: HyperLogue_ABI,
                functionName: "claimFromHyperlogue",
                args: [hyperlogue.id, BigInt(data.rewardAmount), data.merkleProof.map((proof: any) => proof as `0x${string}`), client.account?.address as `0x${string}`],
            });

            const walletClient = await getWalletClient();

            // Use the new transaction system
            const result = await sendTransaction(walletClient, {
                contractAddress: HyperLogue_ADDRESS as `0x${string}`,
                contractData,
                description: "Claiming rewards",
                rewardAmount: formatUnits(BigInt(data.rewardAmount), tokenDecimals),
                tokenSymbol: tokenSymbol,
                // Use the correct reward token address (participationToken for token exchange, payoutToken for others)
                tokenAddress: rewardTokenAddress as `0x${string}`,
                onSuccess: async (txHash: string) => {
                    // Update submission claim status in the database
                    try {
                        const response = await fetch('/api/submissions/updateClaimStatus', {
                            method: 'POST',
                            headers: {
                                ...getCsrfHeaders(),
                                'Content-Type': 'application/json',
                            },
                            body: JSON.stringify({
                                hyperlogueId: hyperlogue.id,
                                txHash: txHash
                            }),
                        });

                        const updateData = await response.json();
                        if (updateData.success) {
                            // Check if this is the first claim and handle agency fee
                            if (updateData.isFirstClaim) {
                                try {
                                    const agencyFeeResponse = await fetch('/api/hyperlogue/agency-fee', {
                                        method: 'POST',
                                        headers: {
                                            ...getCsrfHeaders(),
                                            'Content-Type': 'application/json',
                                        },
                                        body: JSON.stringify({
                                            hyperlogueId: hyperlogue.id,
                                            txHash: txHash,
                                            payoutTokenAddress: rewardTokenAddress
                                        }),
                                    });

                                    const agencyFeeData = await agencyFeeResponse.json();
                                    if (!agencyFeeData.success) {
                                        console.error("Failed to create agency commission transaction:", agencyFeeData.error);
                                    }
                                } catch (agencyError) {
                                    console.error("Error creating agency commission transaction:", agencyError);
                                }
                            }

                            // Update local state to reflect claim status
                            setAlreadyClaimed(true);
                            toast({
                                title: "Success",
                                description: "Rewards claimed successfully!"
                            });
                        } else {
                            console.error("Failed to update submission claim status:", updateData.error);
                            toast({
                                title: "Warning",
                                description: "Rewards claimed but status update failed. Please contact support.",
                                variant: "destructive"
                            });
                        }
                    } catch (error) {
                        console.error("Error updating submission claim status:", error);
                        toast({
                            title: "Warning",
                            description: "Rewards claimed but status update failed. Please contact support.",
                            variant: "destructive"
                        });
                    }
                    setIsSubmitting(false);
                },
                onError: (error: Error) => {
                    console.error("Error claiming rewards:", error);
                    if (isInsufficientEthError(error)) {
                        showInsufficientEthError();
                    } else {
                        toast({
                            title: "Error",
                            description: "Error claiming rewards",
                            variant: "destructive"
                        });
                    }
                    setIsSubmitting(false);
                },
            });

            if (!result.success) {
                console.error("Transaction failed:", result.error);
                setIsSubmitting(false);
            }

        } catch (error) {
            console.error("Error in claim rewards process:", error);
            toast({
                title: "Error",
                description: "An error occurred while claiming rewards",
                variant: "destructive"
            });
            setIsSubmitting(false);
        }
    }

    const handleFinalWithTransaction = async (sendTransaction: any) => {
        if (!canPerformAction) {
            return;
        }

        if (isClaim) {
            await handleClaimRewardsWithTransaction(sendTransaction);
        } else {
            // If payout root is already posted, navigate to results page instead of posting
            if (isPayoutRootPosted) {
                router.push(`/hyperlogues/${hyperlogue.id}/posted`);
                return;
            }
            await handlePostPayoutRootWithTransaction(sendTransaction);
        }
    }

    return (
        <TransactionProvider>
            {(sendTransaction) => (
                <header className="sticky top-0 z-40 flex  items-center justify-between border-b border-gray-200 bg-white">
                    <div className="bg-white w-full overflow-x-auto">
                        <div className={`mx-auto pl-2 pr-2`}>
                            <div className="relative flex items-center gap-2">
                                <button
                                    onClick={() => window.history.back()}
                                    className="flex-shrink-0 p-2 ml-1 rounded-full border-2 border-transparent hover:border-black transition-colors"
                                >
                                    <Image
                                        src="/assets/arrow.svg"
                                        alt="back"
                                        width={24}
                                        height={24}
                                        className="h-6 w-6"
                                    />
                                </button>
                                <div className="flex items-center gap-3">
                                    <h1 className="text-xl font-bold text-gray-900">{title}</h1>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div className="flex flex-row items-end mx-4 gap-2">

                        {showInsightMatches && submissionId && (hyperlogue.isPayoutRootPosted) && (
                            <Button
                                className="my-2"
                                variant="outline"
                                onClick={() => {
                                    // Use the correct path format and ensure navigation works
                                    const matchesPath = `/hyperlogues/${hyperlogue.id}/insight/matches?submissionId=${submissionId}`;
                                    router.push(matchesPath);
                                }}
                            >
                                <span className="hidden md:block">Insight Matches</span>
                            </Button>
                        )}

                        {/* For free HLs: show button for creator (Post/View Results) but hide claim for participants */}
                        {(hyperlogue.hyperlogueType !== HyperlogueCategory.FREE || hyperlogue.user.privyId === user?.privyId) && (
                            <Button
                                className="my-2"
                                onClick={() => handleFinalWithTransaction(sendTransaction)}
                                disabled={!canPerformAction || alreadyClaimed || isSubmitting}
                                variant={alreadyClaimed ? "outline" : (canPerformAction ? "default" : "outline")}
                            >
                                {isSubmitting ? (
                                  <>
                                    <Loader2 className="animate-spin mr-2 h-4 w-4" />
                                    <span className="hidden md:block">Processing...</span>
                                  </>
                                ) : alreadyClaimed ? (
                                    <span className="text-gray-500">Already Claimed</span>
                                ) : (
                                    <span className="hidden md:block">
                                        {!isClaim ? (isPayoutRootPosted ? "View Results" : "Post Results") :
                                         tokenRedemptionStatus.isTokenExchange && !tokenRedemptionStatus.canClaim ?
                                         `Available ${tokenRedemptionStatus.redemptionDate?.toLocaleDateString()}` :
                                         "Claim Rewards"}
                                    </span>
                                )}
                                <PlusIcon className={`block h-5 md:hidden ${alreadyClaimed ? "text-gray-500" : ""}`} />
                            </Button>
                        )}
                    </div>
                </header >
            )}
        </TransactionProvider>
    );
};

export default HyperlogueStageNav;
