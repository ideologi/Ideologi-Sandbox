"use client";

import { useState, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useHyperlogueForm } from "@/app/lib/store/hyperlogueForm";
import { toast } from "@/components/ui/use-toast";
import { Loader2, MoveLeft } from "lucide-react";
import { type UseFormReturn } from "react-hook-form";
import { type HyperlogueFormData } from "@/app/lib/types/hyperlogue";
import Image from "next/image";
import { markHyperloguePublished } from "@/app/lib/notifications/helpers";
import { useSmartWallets } from "@privy-io/react-auth/smart-wallets";
import { useUnsponsoredSmartAccount } from "@/app/hooks/useUnsponsoredSmartAccount";
import { publicClient } from "@/app/lib/client";
import { hlAddress } from "@/app/lib/constants";
import { HyperLogue_ABI } from "@/app/lib/contract";
import { HyperlogueCategory } from "@/app/lib/constants";
import { estimateUserOperationFeeWei } from "@/app/lib/userOpGas";
import { JOIN_GAS_HEADROOM_WEI } from "@/app/ui/hyperlogues/join-form-utils";
import { showInsufficientEthError } from "@/components/ui/insufficient-eth-dialog";


interface HyperlogueCreationNavProps {
  form: UseFormReturn<HyperlogueFormData>;
  onPublish: () => Promise<boolean>;
  showSubmitButton?: boolean;
  hasAgreedToLicense: boolean;
}

const HyperlogueCreationNav = ({ form, onPublish, showSubmitButton = true, hasAgreedToLicense }: HyperlogueCreationNavProps) => {
  const pathname = usePathname();
  const router = useRouter();
  const { resetForm, asyncState, saveAsDraft, clearError } = useHyperlogueForm();
  const { client } = useSmartWallets();
  const { getClient: getWalletClient } = useUnsponsoredSmartAccount();

  const [isPublishing, setIsPublishing] = useState(false);
  const [hasPublished, setHasPublished] = useState(false);

  useEffect(() => {
    resetForm();
  }, [pathname, resetForm]);

  const stages = [
    { name: "Create a Hyperlogue", href: "/hyperlogues/create" },
    { name: "Preview", href: "/hyperlogues/preview" },
  ];

  const handleSaveAsDraft = async () => {
    const isValid = await form.trigger();
    if (!isValid) {
      toast({
        title: "Validation Error",
        description: "Please ensure all values are valid before proceeding.",
        variant: "destructive",
      });
      return;
    }

    // Clear any previous errors and attempt save
    clearError();
    const success = await saveAsDraft();

    // Show appropriate feedback
    if (success) {
      toast({
        title: "Success",
        description: "Draft saved successfully",
      });
    } else if (asyncState.error) {
      toast({
        title: "Error",
        description: asyncState.error,
        variant: "destructive",
      });
    }
  };

  const handlePublish = async () => {
    // onPublish opens the licence deed when it hasn't been accepted. The
    // licence field only fills in on acceptance, so validating first would
    // always fail and bury the deed behind an error toast.
    if (!hasAgreedToLicense) {
      await onPublish();
      return;
    }

    // formState is a snapshot of the last render, so it still reads clean
    // immediately after trigger(). Only the returned result is current.
    const isValid = await form.trigger();

    if (!isValid) {
      toast({
        title: "Validation Error",
        description: "Please complete all required fields before publishing.",
        variant: "destructive",
      });
      return;
    }

    // Check ETH balance before proceeding
    if (!client?.account?.address) {
      toast({
        title: "Wallet Error",
        description: "Please connect your wallet before publishing.",
        variant: "destructive",
      });
      return;
    }

    try {
      // Calculate the actual required ETH fees based on hyperlogue type
      const formData = form.getValues();

      // Get the base initiator platform fee
      const initiatorFees = await publicClient.readContract({
        address: hlAddress as `0x${string}`,
        abi: HyperLogue_ABI,
        functionName: "getInitiatorPlatformFee",
        args: [],
      }) as readonly [bigint, bigint, bigint];

      // Determine hyperlogue type and extract the appropriate fee
      // [0] = funded (CROWDFUND), [1] = unfunded (FREE), [2] = tokenExchange (TOKEN_EXCHANGE)
      let initiatorFee: bigint;
      if (formData.hyperlogueType === HyperlogueCategory.CROWDFUND) {
        initiatorFee = initiatorFees[0]; // Funded fee
      } else if (formData.hyperlogueType === HyperlogueCategory.TOKEN_EXCHANGE) {
        initiatorFee = initiatorFees[2]; // Token exchange fee
      } else {
        initiatorFee = initiatorFees[1]; // Unfunded fee for FREE hyperlogues
      }

      let additionalParticipantFee = BigInt(0);

      // For FREE hyperlogues, calculate additional participant fee
      if (formData.hyperlogueType === HyperlogueCategory.FREE) {
        try {
          const [perParticipantFeeResult, freeParticipantsResult] = await Promise.all([
            publicClient.readContract({
              address: hlAddress as `0x${string}`,
              abi: HyperLogue_ABI,
              functionName: "getPerParticipantFeeForUnfundedHyperlogues",
            }),
            publicClient.readContract({
              address: hlAddress as `0x${string}`,
              abi: HyperLogue_ABI,
              functionName: "getFreeParticipantsForUnfundedHyperlogues",
            })
          ]);

          const perParticipantFee = perParticipantFeeResult as bigint;
          const freeParticipants = Number(freeParticipantsResult);

          // Calculate additional fee for participants over free limit
          const participantsOverFreeLimit = Math.max(0, formData.maxParticipants - freeParticipants);

          if (participantsOverFreeLimit > 0) {
            additionalParticipantFee = BigInt(participantsOverFreeLimit) * perParticipantFee;
          }
        } catch (error) {
          console.error("Error calculating unfunded participant fees:", error);
        }
      }

      const totalInitiatorFee = initiatorFee + additionalParticipantFee;

      let networkFeeWei = JOIN_GAS_HEADROOM_WEI;
      try {
        networkFeeWei = await estimateUserOperationFeeWei(await getWalletClient(), [
          { to: hlAddress as `0x${string}`, value: totalInitiatorFee },
        ]);
      } catch (error) {
        console.error("Failed to estimate the network fee", error);
      }

      const requiredEth = totalInitiatorFee + networkFeeWei;

      const balance = await publicClient.getBalance({
        address: client.account.address as `0x${string}`,
      });

      if (balance < requiredEth) {
        showInsufficientEthError();
        return;
      }
    } catch (error) {
      console.error("Error checking ETH balance:", error);
      toast({
        title: "Balance Check Failed",
        description: "Could not verify ETH balance. Please try again.",
        variant: "destructive",
      });
      return;
    }

    setIsPublishing(true);
    try {
      // await publishHyperlogue()
      const success = await onPublish();
      if (success) {
        // Mark hyperlogue as published to trigger notification
        markHyperloguePublished();
        setHasPublished(true);

        toast({
          title: "Success",
          description: "Hyperlogue published successfully",
        });
        resetForm();
        router.push("/hyperlogues?published=true");
      }
    } catch (error) {
      console.error("Error publishing hyperlogue:", error);
      toast({
        title: "Error",
        description: "Failed to publish. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsPublishing(false);
    }
  };

  return (
    <nav className="relative w-full sticky top-0 bg-white z-40 overflow-x-auto">
      <div className="mx-auto pl-2">
        <div className="flex items-center justify-between py-1">
          <div className="flex items-center gap-2">
            <div
              onClick={() => router.back()}
              className="flex items-center hover:bg-gray-50 rounded-full transition-colors cursor-pointer"
            >
              <Link href="/activity" className="flex-shrink-0 p-2 rounded-full border-2 border-transparent hover:border-black transition-colors ">
                <Image
                  src="/assets/arrow.svg"
                  alt="back"
                  width={24}
                  height={24}
                  className="h-6 w-6"
                />
              </Link>
            </div>
            <div className="flex space-x-6 ">
              <h1 className="flex text-xl font-bold text-gray-900 whitespace-nowrap items-center mr-6">Hyperlogue Creation</h1>
              {/* {pathname === "/hyperlogues/create" ? (
                <Link
                  href={stages[0].href}
                  className={`
                      relative py-4 text-sm font-bold transition-colors
                      ${
                        pathname === stages[0].href
                          ? "text-black border-b-4 border-black"
                          : "text-gray-500 hover:text-gray-600"
                      }
                    `}
                >
                  {stages[0].name}
                </Link>
              ) : (
                <Link
                  href={stages[0].href}
                  className={`
                  relative py-4 text-sm font-bold transition-colors
                  ${
                    pathname === stages[0].href
                      ? "text-black border-b-4 border-black"
                      : "text-gray-500 hover:text-gray-600"
                  }
                `}
                >
                  Hyperlogue Creation
                </Link>
              )} */}

              {pathname === "/hyperlogues/preview" && (
                <Link
                  href={stages[1].href}
                  className={`
                      relative py-4 text-sm font-bold transition-colors
                      ${pathname === stages[1].href
                      ? "text-black "
                      : "text-gray-500 hover:text-gray-600"
                    }
                    `}
                >
                  {stages[1].name}
                </Link>
              )}
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                onClick={handleSaveAsDraft}
                disabled={asyncState.isLoading || isPublishing || hasPublished}
              >
                {asyncState.isLoading && asyncState.lastOperation === "saveAsDraft" ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  "Save as Draft"
                )}
              </Button>
              {showSubmitButton && (
                <Button
                  onClick={handlePublish}
                  disabled={isPublishing}
                  variant={hasAgreedToLicense ? "default" : "outline"}
                  className={`mr-4 px-16`}
                >
                  {isPublishing ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-8 animate-spin" />
                      {hasAgreedToLicense ? "Publishing..." : "Waiting"}
                    </>
                  ) : (
                    hasAgreedToLicense ? "Publish" : "Agreement"
                  )}
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
      <div className="absolute bottom-0 left-0 right-0 h-[1px] bg-gray-200" />
    </nav>
  );
};

export default HyperlogueCreationNav;
