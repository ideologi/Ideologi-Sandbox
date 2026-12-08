"use client";

import React, { useMemo, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { HyperlogueCategory } from "@/app/lib/constants";

import HyperlogueCreationNav from "./HyperlogueCreationNav";
import { LicenseDialog } from "./LicenseDialog";
import { useToast } from "@/components/ui/use-toast";
import { SupportedToken } from "@/db/schema";
import { TransactionProvider } from "@/components/TransactionProvider";
import { DBUser } from "@/app/types/user";

import { logger } from "./creation-form/utils";
import { useHyperlogueForm } from "@/app/lib/store/hyperlogueForm";

import {
  useContractData,
  useFormSynchronization,
  useHyperlogueValidation,
  useScheduleManagement,
  useParticipantValidation,
  usePublishHyperlogue,
} from "./creation-form/hooks";

import { HyperlogueTypeSelector } from "./creation-form/components/HyperlogueTypeSelector";
import { BasicInformationSection } from "./creation-form/components/BasicInformationSection";
import { DraftActionsSection } from "./creation-form/components/DraftActionsSection";
import { ParticipantSection } from "./creation-form/components/ParticipantSection";
import { FinancialsSection } from "./creation-form/components/FinancialsSection";
import { ScheduleSection } from "./creation-form/components/ScheduleSection";
import { LicensesSection } from "./creation-form/components/LicensesSection";

const HyperlogueCreationForm = ({
  settings,
  supportedTokens,
  currentUser,
}: {
  settings: any;
  supportedTokens: SupportedToken[];
  currentUser?: DBUser | null;
}) => {
  const { toast } = useToast();

  // Get isDirty state from the hyperlogue form store
  const { isDirty } = useHyperlogueForm();

  // Platform-configured minimum participants per HL type (fallback to absolute floor 7)
  const minParticipantsSettings = useMemo(
    () => ({
      funded:        (settings?.minParticipantsFunded        ?? 7) as number,
      unfunded:      (settings?.minParticipantsUnfunded      ?? 7) as number,
      tokenExchange: (settings?.minParticipantsTokenExchange ?? 7) as number,
    }),
    [
      settings?.minParticipantsFunded,
      settings?.minParticipantsUnfunded,
      settings?.minParticipantsTokenExchange,
    ],
  );

  // Use custom hooks for organized state management
  const {
    minDateTime,
    submissionStartOffsets,
    minimumMaxParticipants,
    contractDataError,
    isLoadingContractData,
  } = useContractData({ settings });

  // Initialize form validation without stored data first
  const { form, defaultToken } = useHyperlogueValidation({
    minimumMaxParticipants,
    minParticipantsSettings,
    storedFormData: null,
    supportedTokens,
    minDateTime,
  });

  const {
    storedFormData,
    updateFormData,
    resetForm,
    publishHyperlogue,
    validationComplete,
    staleDataCorrections,
    runStaleDataValidation,
  } = useFormSynchronization({
    form,
    minimumMaxParticipants,
    minParticipantsSettings,
    supportedTokens,
    minDateTime,
    isLoadingContractData,
  });

  const { handleTimeChange } = useScheduleManagement({
    form,
    minDateTime,
    storedFormData,
    updateFormData,
  });

  const {
    control,
    register,
    watch,
    formState: { errors },
    reset,
  } = form;

  // Watch fields for dependencies and time calculations (optimized)
  const submissionPeriodDate = watch("schedule.submissionPeriod.date");
  const evaluationStartDate = watch("schedule.evaluationStart.date");
  const evaluationEndDate = watch("schedule.evaluationEnd.date");
  const insightPublishingDate =
    watch("schedule.insightPublishing.date") || new Date();

  // Watch fields for participation calculations
  const minParticipants = watch("minParticipants");
  const matchesToEvaluate = watch("matchesToEvaluate");
  const hyperlogueType = watch("hyperlogueType");

  // Use participant validation hook
  useParticipantValidation({
    form,
    minParticipants,
    matchesToEvaluate,
    hyperlogueType,
    minimumMaxParticipants,
    minParticipantsSettings,
  });

  // Publish hyperlogue state
  const [licenseDialogOpen, setLicenseDialogOpen] = useState(false);
  const [hasAgreedToLicense, setHasAgreedToLicense] = useState(false);

  const { handlePublish } = usePublishHyperlogue({
    form,
    settings,
    supportedTokens,
    publishHyperlogue,
    hasAgreedToLicense,
    setLicenseDialogOpen,
    minimumMaxParticipants,
  });

  const handleLicenseClick = (e: React.MouseEvent) => {
    e.preventDefault();
    if (!hasAgreedToLicense) {
      setLicenseDialogOpen(true);
    }
  };

  // Handle token validation error
  if (!supportedTokens.length) {
    toast({
      title: "Error",
      description: "No supported tokens found",
      variant: "destructive",
    });
  }

  // Handle contract data loading error
  if (contractDataError) {
    logger.warn("Contract data error", { error: contractDataError });
  }

  return (
    <TransactionProvider>
      {(sendTransaction) => (
        <>
          <HyperlogueCreationNav
            form={form}
            onPublish={() => handlePublish(sendTransaction)}
            hasAgreedToLicense={hasAgreedToLicense}
          />
          <Card className="p-6 shadow-none border-0">
            <CardContent className="space-y-8">
              {/* Hyperlogue Type Selection */}
              <HyperlogueTypeSelector
                control={control}
                settings={settings}
                currentUser={currentUser}
              />

              <div className="w-full border-b-2 border-gray-200"></div>

              {/* Basic Info Section */}
              <div className="space-y-3">
                <DraftActionsSection
                  form={form}
                  reset={reset}
                  storedFormData={storedFormData}
                  supportedTokens={supportedTokens}
                  defaultToken={defaultToken}
                  minDateTime={minDateTime}
                  minimumMaxParticipants={minimumMaxParticipants}
                  updateFormData={updateFormData}
                  resetForm={resetForm}
                  runStaleDataValidation={runStaleDataValidation}
                />
                <BasicInformationSection
                  control={control}
                  register={register}
                  errors={errors}
                />
              </div>

              <div className="w-full border-b-2 border-gray-200"></div>

              {/* Participation Section */}
              <ParticipantSection
                form={form}
                register={register}
                errors={errors}
                minimumMaxParticipants={minimumMaxParticipants}
                minParticipantsSettings={minParticipantsSettings}
                hasAgreedToLicense={hasAgreedToLicense}
                handleLicenseClick={handleLicenseClick}
              />

              <div className="w-full border-b-2 border-gray-200"></div>

              <FinancialsSection
                control={control}
                form={form}
                errors={errors}
                watch={watch}
                supportedTokens={supportedTokens}
                settings={settings}
              />

              {/* Only show border if there was a Financials section */}
              {hyperlogueType !== HyperlogueCategory.FREE && (
                <div className="w-full border-b-2 border-gray-200"></div>
              )}

              <ScheduleSection
                control={control}
                form={form}
                errors={errors}
                watch={watch}
                minDateTime={minDateTime}
                submissionStartOffsets={submissionStartOffsets}
                submissionPeriodDate={submissionPeriodDate}
                evaluationStartDate={evaluationStartDate}
                evaluationEndDate={evaluationEndDate}
                insightPublishingDate={insightPublishingDate}
                handleTimeChange={handleTimeChange}
              />

              <LicensesSection control={control} errors={errors} />
            </CardContent>
          </Card>
          <LicenseDialog
            open={licenseDialogOpen}
            onOpenChange={(open) => {
              setLicenseDialogOpen(open);
              if (!open && !hasAgreedToLicense) {
                form.setValue("licenses", [], { shouldValidate: true });
              }
            }}
            onAgree={() => {
              setHasAgreedToLicense(true);
              setLicenseDialogOpen(false);
              form.setValue("licenses", ["cc4"], { shouldValidate: true });
            }}
          />
        </>
      )}
    </TransactionProvider>
  );
};

export default HyperlogueCreationForm;
