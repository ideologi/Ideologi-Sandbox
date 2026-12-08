"use client";

import React from "react";
import { format } from "date-fns";
import { useHyperlogueForm } from "@/app/lib/store/hyperlogueForm";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Share2, Bookmark, Flag } from "lucide-react";
import {
  type HyperlogueFormData,
  hyperlogueFormSchema,
} from "@/app/lib/types/hyperlogue";
import { ScrollArea } from "@/components/ui/scroll-area";
import MarkdownRenderer from "@/components/MarkdownRenderer";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import HyperlogueCreationNav from "@/components/hyperlogue/HyperlogueCreationNav";
import { Separator } from "@/components/ui/separator";
import { formatToFullDate, formatToTime } from "@/app/lib/dateHelpers";

const PreviewHyperlogue = ({
  profilePictureUrl,
  name,
  showSubmitButton = false,
}: {
  profilePictureUrl?: string;
  name?: string;
  showSubmitButton?: boolean;
}) => {
  const { formData: storedFormData } = useHyperlogueForm();

  const form = useForm<HyperlogueFormData>({
    resolver: zodResolver(hyperlogueFormSchema),
    defaultValues: {
      inquest: storedFormData?.inquest || "",
      description: storedFormData?.description || "",
      minParticipants: storedFormData?.minParticipants || 12,
      matchesToEvaluate: storedFormData?.matchesToEvaluate || 5,
      licenses: storedFormData?.licenses || [],
      financials: {
        token: storedFormData?.financials?.token || "deo",
        initiatorContribution:
          storedFormData?.financials?.initiatorContribution || "10000",
        participationContribution:
          storedFormData?.financials?.participationContribution || "10",
      },
      schedule: {
        submissionPeriod: {
          date: storedFormData.schedule?.submissionPeriod.date || new Date(),
          time: storedFormData.schedule?.submissionPeriod.time || new Date(),
        },
        evaluationStart: {
          date: storedFormData?.schedule?.evaluationStart.date || new Date(),
          time: storedFormData?.schedule?.evaluationStart.time || new Date(),
        },
        evaluationEnd: {
          date: storedFormData?.schedule?.evaluationEnd.date || new Date(),
          time: storedFormData?.schedule?.evaluationEnd.time || new Date(),
        },
        insightPublishing: {
          date: storedFormData?.schedule?.insightPublishing.date || new Date(),
          time: storedFormData?.schedule?.insightPublishing.time || new Date(),
        },
      },
    },
  });

  const handlePublish = async (): Promise<boolean> => {
    return false; // Return success status
  };

  return (
    <>
      <HyperlogueCreationNav
        form={form}
        onPublish={handlePublish}
        showSubmitButton={showSubmitButton}
        hasAgreedToLicense={false}
      />
      <h1 className="text-xl font-bold text-gray-950 p-6">
        Hyperlogue Details
      </h1>
      <div className="max-w-4xl mx-auto py-8 px-4 space-y-8">
        {/* Header Section */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-4">{storedFormData.inquest}</h1>
          <div className="flex items-center justify-between gap-4 mb-6">
            <div className="flex items-center gap-2">
              <Avatar className="h-8 w-8">
                <AvatarImage src={profilePictureUrl} alt="Author" />
                <AvatarFallback>MJ</AvatarFallback>
              </Avatar>
              <span className="text-sm font-medium">{name}</span>
            </div>
            <span className="text-sm text-gray-600">
              Published on {format(new Date(), "MMMM d, yyyy")}
            </span>
          </div>

          {/* Stats Bar */}
          <div className="flex items-center justify-between py-2 border-y border-gray-200 font-semibold	">
            <div className="flex gap-8">
              <div>
                <span className="font-bold">
                  {storedFormData.minParticipants}
                </span>
                <span className="ml-2">Participants</span>
              </div>
              <div>
                <span className="font-bold">
                  {storedFormData.financials?.participationContribution}
                </span>
                <span className="ml-2">{storedFormData.financials?.token}</span>
              </div>
            </div>
            <div className="flex gap-2 items-center">
              <div className="">
                <span className="font-bold">
                  {storedFormData.financials?.initiatorContribution}
                </span>
                <span className="ml-2">{storedFormData.financials?.token}</span>
              </div>
              <Button
                variant="outline"
                size="icon"
                className="rounded-full border-black"
              >
                <Bookmark className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                className="rounded-full border-black"
              >
                <Share2 className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                className="rounded-full border-black"
              >
                <Flag className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>

        {/* Description */}
        {storedFormData.description ? (
          <ScrollArea className="h-[calc(100vh-300px)] mb-8">
            <MarkdownRenderer
              source={
                storedFormData.description || "No description provided."
              }
              style={{
                fontSize: "20px",
                letterSpacing: "0.2px",
                lineHeight: "36px",
                color: "#4D566C",
                fontFamily: "Figtree",
                wordWrap: "break-word",
                overflowWrap: "break-word",
                wordBreak: "break-word",
                maxWidth: "100%",
                backgroundColor: "transparent"
              }}
            />
          </ScrollArea>
        ) : (
          "No description provided."
        )}

        <Separator className="my-8" />

        {/* Participation Section */}
        <section className="space-y-6">
          <h2 className="text-2xl font-semibold">Participation</h2>

          <div className="grid grid-cols-2 gap-x-16">
            <div className="space-y-6">
              <div>
                <p className="text-gray-500 mb-1 font-medium">
                  Minimum Number of Participants
                </p>
                <p className="text-2xl">{storedFormData.minParticipants}</p>
              </div>
              <div>
                <p className="text-gray-500 mb-1 font-medium">
                  Maximum number of Matches to Evaluate
                </p>
                <p className="text-2xl">{storedFormData.matchesToEvaluate}</p>
              </div>
            </div>

            <div>
              <p className="text-gray-500 mb-1 font-medium">
                Participation Agreement
              </p>
              <div className="border rounded-lg p-3 border-gray-200">
                Creative Commons Attribution 4.0 International
              </div>
            </div>
          </div>

          <Separator className="my-8" />
        </section>

        {/* Financials Section */}
        <section className="space-y-6">
          <h2 className="text-2xl font-semibold">Financials</h2>

          <div className="grid grid-cols-3 gap-x-8">
            <div>
              <p className="text-gray-500 mb-1 font-medium">
                Token of Exchange
              </p>
              <p className="text-xl">{storedFormData.financials?.token}</p>
            </div>
            <div>
              <p className="text-gray-500 mb-1 font-medium">
                Initiator Contribution
              </p>
              <p className="text-xl">
                {storedFormData.financials?.initiatorContribution}{" "}
                {storedFormData.financials?.token}
              </p>
            </div>
            <div>
              <p className="text-gray-500 mb-1 font-medium">
                Participation Contribution Minimum
              </p>
              <p className="text-xl">
                {storedFormData.financials?.participationContribution}{" "}
                {storedFormData.financials?.token}
              </p>
            </div>
          </div>

          <Separator className="my-8" />
        </section>

        {/* Schedule Section */}
        <section className="space-y-6">
          <h2 className="text-2xl font-semibold">Schedule</h2>

          <div className="space-y-6">
            <Separator orientation="vertical" />
            <div className="flex">
              <div className="w-48 space-y-1">
                <p className="text-gray-500">
                  {formatToFullDate(
                    storedFormData.schedule?.submissionPeriod.date ?? ""
                  )}
                </p>
                <p className="font-bold">
                  {formatToTime(
                    storedFormData.schedule?.submissionPeriod.time ?? ""
                  )}
                </p>
              </div>
              <p className="font-semibold text-xl">Contribution Deadline</p>
            </div>

            <div className="flex">
              <div className="w-48 space-y-1">
                <p className="text-gray-500">
                  {formatToFullDate(
                    storedFormData.schedule?.evaluationStart.date ?? ""
                  )}
                </p>
                <p className="font-bold">
                  {formatToTime(
                    storedFormData.schedule?.evaluationStart.time ?? ""
                  )}
                </p>
              </div>
              <p className="font-semibold text-xl">Start of Evaluation</p>
            </div>

            <div className="flex">
              <div className="w-48 space-y-1">
                <p className="text-gray-500">
                  {formatToFullDate(
                    storedFormData.schedule?.evaluationEnd.date ?? ""
                  )}
                </p>
                <p className="font-bold">
                  {formatToTime(
                    storedFormData.schedule?.evaluationEnd.time ?? ""
                  )}
                </p>
              </div>
              <p className="font-semibold text-xl">Evaluation Completion</p>
            </div>

            <div className="flex">
              <div className="w-48 space-y-1">
                <p className="text-gray-500">
                  {formatToFullDate(
                    storedFormData.schedule?.insightPublishing.date ?? ""
                  )}
                </p>
                <p className="font-bold">
                  {formatToTime(
                    storedFormData.schedule?.insightPublishing.time ?? ""
                  )}
                </p>
              </div>
              <p className="font-semibold text-xl">
                Insight Publishing & Payout/Redemption
              </p>
            </div>
          </div>
        </section>
      </div>
    </>
  );
};

export default PreviewHyperlogue;
