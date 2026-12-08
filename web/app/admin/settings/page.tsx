import { Suspense } from "react";
import {
  SettingsForm,
  type SettingsFormData,
} from "@/components/admin/SettingsForm";
import { validateAdminAccess } from "@/app/lib/server/utils";
import { canAccessPage } from "@/app/lib/admin-roles";
import { getContractSettings } from "@/app/lib/server/contract-roles";
import { db } from "@/db";
import { redirect } from "next/navigation";

export const dynamic = 'force-dynamic';
export const revalidate = 0; // Disable caching to always fetch fresh data

export default async function AdminSettingsPage() {
  try {
    const { isAuthorized, dbRole, walletAddress } = await validateAdminAccess();
    if (!isAuthorized || !dbRole || !walletAddress || !canAccessPage(dbRole, "/admin/settings")) {
      redirect("/");
    }

    // Get contract settings
    const contractSettings = await getContractSettings();

    // Get database settings for non-contract fields
    const dbSettings = await db.query.platformSettings.findFirst();

    // Transform the settings to match the expected type
    const settings: SettingsFormData = {
      // Admin contract settings
      signer: contractSettings.signer,
      resultPostRelayer: contractSettings.resultPostRelayer,
      treasury: contractSettings.treasury,
      agencyFeePercentageThreshold: contractSettings.agencyFeePercentageThresholdFunded,
      maxTransactionFeePercentage: contractSettings.maxContributionFeePercentage?.funded,

      // Maintainer contract settings (using funded as default for legacy form fields)
      transactionFeePercentage: contractSettings.contributionFeePercentage?.funded / 100, // Convert basis points to percentage
      initiatorGasFee: contractSettings.initiatorPlatformFee?.funded,
      entrantGasFee: contractSettings.participantPlatformFee?.funded,
      initiatorPeripheryPlatformFee: contractSettings.initiatorPeripheryPlatformFee?.funded,
      freeParticipantsForUnfundedHyperlogues: contractSettings.freeParticipantsForUnfundedHyperlogues,
      perParticipantFeeForUnfundedHyperlogues: contractSettings.perParticipantFeeForUnfundedHyperlogues,
      // Convert contract seconds -> hours for UI fields labeled "(Hours)"
      bufferTimeHours: contractSettings.minOffsetForSubmissionStart?.funded != null ? Math.round(contractSettings.minOffsetForSubmissionStart.funded / 3600) : undefined,
      defaultPostResultsGraceOffset: contractSettings.defaultPostResultsGraceOffset?.funded != null ? Math.round(contractSettings.defaultPostResultsGraceOffset.funded / 3600) : undefined,
      maxPostResultsGraceOffset: contractSettings.maxPostResultsGraceOffset?.funded != null ? Math.round(contractSettings.maxPostResultsGraceOffset.funded / 3600) : undefined,
      minimumMaxParticipants: contractSettings.minimumMaxParticipants?.funded,
      maxRewardClaimOffset: contractSettings.maxRewardClaimOffsetTokenExchange != null ? Math.round(contractSettings.maxRewardClaimOffsetTokenExchange / 3600) : undefined,
      // Database-only settings
      requireEmailVerification: dbSettings?.requireEmailVerification ?? true,
      requireApproval: dbSettings?.requireApproval ?? false,
      emailNotificationsEnabled: dbSettings?.emailNotificationsEnabled ?? true,
      reminderHours: dbSettings?.reminderHours ?? 24,
      autoPublishHyperlogueAfterDeadline: dbSettings?.autoPublishHyperlogueAfterDeadline ?? false,

      // Token Exchange settings
      tokenExchangeEnabledForAll: dbSettings?.tokenExchangeEnabledForAll ?? false,
      tokenExchangeEnabledForWhitelisted: dbSettings?.tokenExchangeEnabledForWhitelisted ?? true,

      // Minimum participants per HL type
      minParticipantsFunded: dbSettings?.minParticipantsFunded ?? 12,
      minParticipantsUnfunded: dbSettings?.minParticipantsUnfunded ?? 12,
      minParticipantsTokenExchange: dbSettings?.minParticipantsTokenExchange ?? 12,
    };

    return (
      <div className="max-w-4xl mx-auto">
        <h1 className="text-2xl font-bold mb-8">Platform Settings</h1>
        <Suspense fallback={<div>Loading settings...</div>}>
          <SettingsForm
            initialSettings={settings}
            walletAddress={walletAddress}
            dbRole={dbRole}
          />
        </Suspense>
      </div>
    );
  } catch (error) {
    console.error("Error loading admin settings:", error);
    return (
      <div className="max-w-4xl mx-auto">
        <h1 className="text-2xl font-bold mb-8">Platform Settings</h1>
        <div className="text-red-500">
          Error loading settings: {error instanceof Error ? error.message : "Unknown error"}
        </div>
      </div>
    );
  }
}
