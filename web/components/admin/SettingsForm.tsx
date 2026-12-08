"use client";

import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { usePrivy } from "@privy-io/react-auth";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { ChevronDown, ChevronRight } from "lucide-react";
import { toast } from "@/components/ui/use-toast";
import { getCsrfHeaders } from "@/app/lib/client/csrf";
import { type DbRole } from "@/app/lib/admin-roles";

const settingsSchema = z.object({
  // Contract fields kept in schema so SettingsFormData type includes them for initialSettings
  signer: z.string().optional(),
  resultPostRelayer: z.string().optional(),
  treasury: z.string().optional(),
  agencyFeePercentageThreshold: z.number().optional(),
  maxTransactionFeePercentage: z.number().optional(),
  transactionFeePercentage: z.number().optional(),
  initiatorGasFee: z.string().optional(),
  entrantGasFee: z.string().optional(),
  initiatorPeripheryPlatformFee: z.string().optional(),
  freeParticipantsForUnfundedHyperlogues: z.number().optional(),
  perParticipantFeeForUnfundedHyperlogues: z.string().optional(),
  bufferTimeHours: z.number().optional(),
  defaultPostResultsGraceOffset: z.number().optional(),
  maxPostResultsGraceOffset: z.number().optional(),
  minimumMaxParticipants: z.number().optional(),
  maxRewardClaimOffset: z.number().optional(),

  // DB settings (editable)
  requireEmailVerification: z.boolean().optional(),
  requireApproval: z.boolean().optional(),
  emailNotificationsEnabled: z.boolean().optional(),
  reminderHours: z.number().optional(),
  autoPublishHyperlogueAfterDeadline: z.boolean().optional(),
  tokenExchangeEnabledForAll: z.boolean().optional(),
  tokenExchangeEnabledForWhitelisted: z.boolean().optional(),
  minParticipantsFunded: z.number().min(7, "Minimum is 7").optional(),
  minParticipantsUnfunded: z.number().min(7, "Minimum is 7").optional(),
  minParticipantsTokenExchange: z.number().min(7, "Minimum is 7").optional(),
});

export type SettingsFormData = z.infer<typeof settingsSchema>;

type HyperlogueType = "funded" | "unfunded" | "tokenExchange";

interface ContractSettings {
  contributionFeePercentage?: { funded: number; tokenExchange: number };
  agencyFeePercentageThresholdFunded?: number;
  maxContributionFeePercentage?: { funded: number; tokenExchange: number };
  initiatorPlatformFee?: { funded: string; unfunded: string; tokenExchange: string };
  participantPlatformFee?: { funded: string; tokenExchange: string };
  initiatorPeripheryPlatformFee?: { funded: string; unfunded: string; tokenExchange: string };
  minOffsetForSubmissionStart?: { funded: number; unfunded: number; tokenExchange: number };
  defaultPostResultsGraceOffset?: { funded: number; unfunded: number; tokenExchange: number };
  maxPostResultsGraceOffset?: { funded: number; unfunded: number; tokenExchange: number };
  minimumMaxParticipants?: { funded: number; unfunded: number; tokenExchange: number };
  maxRewardClaimOffsetTokenExchange?: number;
  freeParticipantsForUnfundedHyperlogues?: number;
  perParticipantFeeForUnfundedHyperlogues?: string;
  signer?: string;
  resultPostRelayer?: string;
  treasury?: string;
}

function ContractValue({ label, value, unit }: { label: string; value?: string | number | null; unit?: string }) {
  const display = value != null && value !== "" ? `${value}${unit ? ` ${unit}` : ""}` : "—";
  return (
    <div className="space-y-1">
      <p className="text-sm font-medium">{label}</p>
      <p className="font-mono text-sm bg-muted px-3 py-2 rounded-md break-all">{display}</p>
    </div>
  );
}

function toHours(seconds?: number | null) {
  if (seconds == null) return null;
  return Math.round(seconds / 3600);
}

export function SettingsForm({
  initialSettings,
  walletAddress,
  dbRole,
}: {
  initialSettings: SettingsFormData;
  walletAddress: string;
  dbRole: DbRole;
}) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isContractSectionOpen, setIsContractSectionOpen] = useState(false);
  const [selectedType, setSelectedType] = useState<HyperlogueType>("funded");
  const [contractSettings, setContractSettings] = useState<ContractSettings>({});

  const { getAccessToken, authenticated } = usePrivy();

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/admin/settings", {
          method: "GET",
          credentials: "include",
        });
        if (!res.ok) return;
        const json = await res.json();
        setContractSettings(json.data ?? {});
      } catch (e) {
        console.error("Failed to load contract settings", e);
      }
    })();
  }, []);

  const form = useForm<SettingsFormData>({
    resolver: zodResolver(settingsSchema),
    defaultValues: initialSettings,
    mode: "onBlur",
  });

  const onSubmit = async (data: SettingsFormData) => {
    if (!authenticated) {
      toast({
        title: "Authentication required",
        description: "Please login to save settings.",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);

    try {
      const accessToken = await getAccessToken();
      if (!accessToken) throw new Error("Failed to get access token");

      const dbUpdateData = {
        walletAddress,
        requireEmailVerification: data.requireEmailVerification,
        requireApproval: data.requireApproval,
        emailNotificationsEnabled: data.emailNotificationsEnabled,
        reminderHours: data.reminderHours,
        autoPublishHyperlogueAfterDeadline: data.autoPublishHyperlogueAfterDeadline,
        tokenExchangeEnabledForAll: data.tokenExchangeEnabledForAll,
        tokenExchangeEnabledForWhitelisted: data.tokenExchangeEnabledForWhitelisted,
        minParticipantsFunded: data.minParticipantsFunded,
        minParticipantsUnfunded: data.minParticipantsUnfunded,
        minParticipantsTokenExchange: data.minParticipantsTokenExchange,
      };

      const dbResponse = await fetch("/api/admin/settings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
          ...getCsrfHeaders(),
        },
        body: JSON.stringify(dbUpdateData),
      });

      if (!dbResponse.ok) {
        const errorText = await dbResponse.text();
        throw new Error(`Failed to save settings: ${dbResponse.status} - ${errorText}`);
      }

      toast({ title: "Settings saved", description: "Platform settings updated successfully." });

      setTimeout(() => window.location.reload(), 1000);
    } catch (error) {
      toast({
        title: "Error saving settings",
        description: error instanceof Error ? error.message : "An unexpected error occurred",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const cs = contractSettings;

  return (
    <div className="space-y-6">
      <Form {...form}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit(form.getValues());
          }}
          className="space-y-8"
        >
          {/* Contract Settings — read-only display for all admin page users */}
          <Collapsible
            open={isContractSectionOpen}
            onOpenChange={setIsContractSectionOpen}
            className="border rounded-lg p-4"
          >
            <CollapsibleTrigger asChild>
              <Button
                variant="ghost"
                className="flex items-center justify-between w-full p-0"
              >
                <h2 className="text-xl font-semibold text-blue-600">Contract Settings</h2>
                {isContractSectionOpen ? (
                  <ChevronDown className="h-4 w-4" />
                ) : (
                  <ChevronRight className="h-4 w-4" />
                )}
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="space-y-6 mt-4">
              <p className="text-sm text-muted-foreground">
                These values are managed via Safe wallet and shown here for reference only.
              </p>

              {/* Core addresses and thresholds */}
              <div>
                <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground mb-3">Core</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <ContractValue label="Signer Address" value={cs.signer ?? initialSettings.signer} />
                  <ContractValue label="Result Post Relayer" value={cs.resultPostRelayer ?? initialSettings.resultPostRelayer} />
                  <ContractValue label="Treasury Address" value={cs.treasury ?? initialSettings.treasury} />
                  <ContractValue
                    label="Agency Fee % Threshold (Basis Points)"
                    value={cs.agencyFeePercentageThresholdFunded ?? initialSettings.agencyFeePercentageThreshold}
                  />
                </div>
              </div>

              {/* Per-type settings */}
              <div>
                <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground mb-3">Per Hyperlogue Type</h3>
                <Tabs
                  value={selectedType}
                  onValueChange={(value) => setSelectedType(value as HyperlogueType)}
                >
                  <TabsList className="grid w-full grid-cols-3">
                    <TabsTrigger value="funded">Funded</TabsTrigger>
                    <TabsTrigger value="unfunded">Unfunded</TabsTrigger>
                    <TabsTrigger value="tokenExchange">Token Exchange</TabsTrigger>
                  </TabsList>

                  <TabsContent value="funded" className="space-y-4 mt-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <ContractValue
                        label="Contribution Fee % (Basis Points)"
                        value={cs.contributionFeePercentage?.funded}
                      />
                      <ContractValue
                        label="Max Contribution Fee % (Basis Points)"
                        value={cs.maxContributionFeePercentage?.funded}
                      />
                      <ContractValue label="Initiator Platform Fee" value={cs.initiatorPlatformFee?.funded} unit="ETH" />
                      <ContractValue label="Participant Platform Fee" value={cs.participantPlatformFee?.funded} unit="ETH" />
                      <ContractValue
                        label="Initiator Periphery Platform Fee"
                        value={cs.initiatorPeripheryPlatformFee?.funded}
                        unit="ETH"
                      />
                      <ContractValue
                        label="Min Offset for Submission Start"
                        value={toHours(cs.minOffsetForSubmissionStart?.funded)}
                        unit="hours"
                      />
                      <ContractValue
                        label="Default Post Results Grace Offset"
                        value={toHours(cs.defaultPostResultsGraceOffset?.funded)}
                        unit="hours"
                      />
                      <ContractValue
                        label="Max Post Results Grace Offset"
                        value={toHours(cs.maxPostResultsGraceOffset?.funded)}
                        unit="hours"
                      />
                      <ContractValue
                        label="Minimum Max Participants"
                        value={cs.minimumMaxParticipants?.funded}
                      />
                    </div>
                  </TabsContent>

                  <TabsContent value="unfunded" className="space-y-4 mt-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <ContractValue label="Initiator Platform Fee" value={cs.initiatorPlatformFee?.unfunded} unit="ETH" />
                      <ContractValue
                        label="Initiator Periphery Platform Fee"
                        value={cs.initiatorPeripheryPlatformFee?.unfunded}
                        unit="ETH"
                      />
                      <ContractValue
                        label="Min Offset for Submission Start"
                        value={toHours(cs.minOffsetForSubmissionStart?.unfunded)}
                        unit="hours"
                      />
                      <ContractValue
                        label="Default Post Results Grace Offset"
                        value={toHours(cs.defaultPostResultsGraceOffset?.unfunded)}
                        unit="hours"
                      />
                      <ContractValue
                        label="Max Post Results Grace Offset"
                        value={toHours(cs.maxPostResultsGraceOffset?.unfunded)}
                        unit="hours"
                      />
                      <ContractValue
                        label="Minimum Max Participants"
                        value={cs.minimumMaxParticipants?.unfunded}
                      />
                      <ContractValue
                        label="Free Participants for Unfunded Hyperlogues"
                        value={cs.freeParticipantsForUnfundedHyperlogues}
                      />
                      <ContractValue
                        label="Per-Participant Fee for Unfunded Hyperlogues"
                        value={cs.perParticipantFeeForUnfundedHyperlogues}
                        unit="ETH"
                      />
                    </div>
                  </TabsContent>

                  <TabsContent value="tokenExchange" className="space-y-4 mt-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <ContractValue
                        label="Contribution Fee % (Basis Points)"
                        value={cs.contributionFeePercentage?.tokenExchange}
                      />
                      <ContractValue
                        label="Max Contribution Fee % (Basis Points)"
                        value={cs.maxContributionFeePercentage?.tokenExchange}
                      />
                      <ContractValue
                        label="Initiator Platform Fee"
                        value={cs.initiatorPlatformFee?.tokenExchange}
                        unit="ETH"
                      />
                      <ContractValue
                        label="Participant Platform Fee"
                        value={cs.participantPlatformFee?.tokenExchange}
                        unit="ETH"
                      />
                      <ContractValue
                        label="Initiator Periphery Platform Fee"
                        value={cs.initiatorPeripheryPlatformFee?.tokenExchange}
                        unit="ETH"
                      />
                      <ContractValue
                        label="Min Offset for Submission Start"
                        value={toHours(cs.minOffsetForSubmissionStart?.tokenExchange)}
                        unit="hours"
                      />
                      <ContractValue
                        label="Default Post Results Grace Offset"
                        value={toHours(cs.defaultPostResultsGraceOffset?.tokenExchange)}
                        unit="hours"
                      />
                      <ContractValue
                        label="Max Post Results Grace Offset"
                        value={toHours(cs.maxPostResultsGraceOffset?.tokenExchange)}
                        unit="hours"
                      />
                      <ContractValue
                        label="Minimum Max Participants"
                        value={cs.minimumMaxParticipants?.tokenExchange}
                      />
                      <ContractValue
                        label="Max Reward Claim Offset"
                        value={toHours(cs.maxRewardClaimOffsetTokenExchange)}
                        unit="hours"
                      />
                    </div>
                  </TabsContent>
                </Tabs>
              </div>
            </CollapsibleContent>
          </Collapsible>

          {/* Application Settings — editable */}
          <div className="space-y-6">
            <h2 className="text-xl font-semibold text-green-600">Application Settings</h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="requireEmailVerification"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                    <div className="space-y-0.5">
                      <FormLabel className="text-base">Require Email Verification</FormLabel>
                      <FormDescription>Users must verify their email before participating</FormDescription>
                    </div>
                    <FormControl>
                      <Switch checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="requireApproval"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                    <div className="space-y-0.5">
                      <FormLabel className="text-base">Require Approval</FormLabel>
                      <FormDescription>Hyperlogues require admin approval before going live</FormDescription>
                    </div>
                    <FormControl>
                      <Switch checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="emailNotificationsEnabled"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                    <div className="space-y-0.5">
                      <FormLabel className="text-base">Email Notifications</FormLabel>
                      <FormDescription>Send email notifications to users</FormDescription>
                    </div>
                    <FormControl>
                      <Switch checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="autoPublishHyperlogueAfterDeadline"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                    <div className="space-y-0.5">
                      <FormLabel className="text-base">Auto Publish After Deadline</FormLabel>
                      <FormDescription>
                        Automatically publish hyperlogues when submission deadline passes
                      </FormDescription>
                    </div>
                    <FormControl>
                      <Switch checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="tokenExchangeEnabledForAll"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                    <div className="space-y-0.5">
                      <FormLabel className="text-base">Token Exchange for All</FormLabel>
                      <FormDescription>Enable token exchange hyperlogues for all users</FormDescription>
                    </div>
                    <FormControl>
                      <Switch checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="tokenExchangeEnabledForWhitelisted"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                    <div className="space-y-0.5">
                      <FormLabel className="text-base">Token Exchange for Whitelisted</FormLabel>
                      <FormDescription>Enable token exchange hyperlogues for whitelisted users</FormDescription>
                    </div>
                    <FormControl>
                      <Switch checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="reminderHours"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Reminder Hours</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        {...field}
                        onChange={(e) => field.onChange(parseInt(e.target.value) || 24)}
                      />
                    </FormControl>
                    <FormDescription>Hours before deadline to send reminder emails</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div>
              <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground mb-3">Minimum Participants per Hyperlogue Type</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <FormField
                  control={form.control}
                  name="minParticipantsFunded"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Funded (Crowdfund)</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          min={7}
                          {...field}
                          onChange={(e) => field.onChange(parseInt(e.target.value) || 12)}
                        />
                      </FormControl>
                      <FormDescription>Min allowed for funded HLs (absolute floor: 7)</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="minParticipantsUnfunded"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Free / Unfunded</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          min={7}
                          {...field}
                          onChange={(e) => field.onChange(parseInt(e.target.value) || 12)}
                        />
                      </FormControl>
                      <FormDescription>Min allowed for free HLs (absolute floor: 7)</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="minParticipantsTokenExchange"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Token Exchange</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          min={7}
                          {...field}
                          onChange={(e) => field.onChange(parseInt(e.target.value) || 12)}
                        />
                      </FormControl>
                      <FormDescription>Min allowed for token exchange HLs (absolute floor: 7)</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </div>
          </div>

          <div className="flex gap-4">
            <Button
              type="button"
              disabled={isSubmitting}
              className="flex-1"
              onClick={(e) => {
                e.preventDefault();
                onSubmit(form.getValues());
              }}
            >
              {isSubmitting ? "Saving..." : "Save Settings"}
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
}
