/**
 * FinancialsSection Component
 *
 * Extracted from HyperlogueCreationForm.tsx with ZERO modifications
 * Handles the entire financials section including crowdfund and token exchange layouts
 */

import React from "react";
import {
  Controller,
  Control,
  UseFormReturn,
  FieldErrors,
  UseFormWatch,
} from "react-hook-form";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import Image from "next/image";
import { HyperlogueFormData } from "@/app/lib/types/hyperlogue";
import { HyperlogueCategory } from "@/app/lib/constants";
import { SupportedToken } from "@/db/schema";

// Tokens carry their own logo URL. There is no bundled icon set to fall back
// on, so a token without one renders its symbol alone rather than requesting
// a file that does not exist.
const TokenIcon: React.FC<{ token: SupportedToken; size: number }> = ({
  token,
  size,
}) => {
  if (!token.logo) {
    return null;
  }

  return (
    <Image
      src={token.logo}
      alt={token.symbol}
      className={size === 20 ? "w-5 h-5" : "w-4 h-4"}
      width={size}
      height={size}
    />
  );
};

interface FinancialsSectionProps {
  control: Control<HyperlogueFormData>;
  form: UseFormReturn<HyperlogueFormData>;
  errors: FieldErrors<HyperlogueFormData>;
  watch: UseFormWatch<HyperlogueFormData>;
  supportedTokens: SupportedToken[];
  settings: any;
}

export const FinancialsSection: React.FC<FinancialsSectionProps> = ({
  control,
  form,
  errors,
  watch,
  supportedTokens,
  settings,
}) => {
  return (
    <>
      {/* Financials Section */}
      {watch("hyperlogueType") !== HyperlogueCategory.FREE && (
        <div className="space-y-4 max-w-6xl">
          <h3 className="text-2xl font-semibold">Financials</h3>

          {/* Crowdfund Layout */}
          {watch("hyperlogueType") === HyperlogueCategory.CROWDFUND && (
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
              <div className="space-y-2">
                <Label className="text-sm font-normal text-[#6B7280]">
                  Token for Exchange
                </Label>
                <Controller
                  name="financials.token"
                  control={control}
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={(value) => {
                        field.onChange(value);
                        const selectedToken = supportedTokens.find(
                          (token) => token.id === value,
                        );
                        if (selectedToken) {
                          form.setValue(
                            "financials.payoutToken",
                            selectedToken.id,
                          );
                          form.setValue(
                            "financials.payoutTokenDecimals",
                            selectedToken.decimals,
                          );
                        }
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select token">
                          {(() => {
                            const token = supportedTokens.find(
                              (t) => t.id === field.value,
                            );
                            return token ? (
                              <div className="flex items-center gap-2">
                                <TokenIcon token={token} size={20} />
                                {token.symbol}
                              </div>
                            ) : (
                              "Select token"
                            );
                          })()}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {supportedTokens.map((token) => (
                          <SelectItem key={token.id} value={token.id}>
                            <div className="flex items-center gap-2">
                              <TokenIcon token={token} size={16} />
                              {token.symbol}
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                {errors.financials?.token && (
                  <p className="text-sm text-red-500">
                    {errors.financials.token.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-normal text-[#6B7280]">
                  Participant Contribution
                </Label>
                <Controller
                  name="financials.participationContribution"
                  control={control}
                  render={({ field }) => (
                    <Input
                      {...field}
                      type="number"
                      placeholder="# of Tokens"
                      min="0"
                      step="any"
                    />
                  )}
                />
                {errors.financials?.participationContribution && (
                  <p className="text-sm text-red-500">
                    {errors.financials.participationContribution.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-normal text-[#6B7280]">
                  Initiator Contribution
                </Label>
                <Controller
                  name="financials.initiatorContribution"
                  control={control}
                  render={({ field }) => (
                    <Input
                      {...field}
                      type="number"
                      placeholder="# of Tokens"
                      min="0"
                      step="any"
                    />
                  )}
                />
                {errors.financials?.initiatorContribution && (
                  <p className="text-sm text-red-500">
                    {errors.financials.initiatorContribution.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-normal text-[#6B7280]">
                  Initiator Commission 0-10% (Optional)
                </Label>
                <Controller
                  name="financials.agencyFee"
                  control={control}
                  render={({ field }) => (
                    <Input
                      {...field}
                      value={field.value ?? ""}
                      onChange={(e) => {
                        const value = e.target.value;
                        field.onChange(value === "" ? "" : value);
                      }}
                      onBlur={(e) => {
                        if (e.target.value === "") field.onChange("0");
                      }}
                      type="number"
                      placeholder="10%"
                      min="0"
                      max={settings?.maxAgencyFeePercentage || 10}
                      step="any"
                    />
                  )}
                />
              </div>
            </div>
          )}

          {/* Token Exchange Layout */}
          {watch("hyperlogueType") === "token_exchange" && (
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
              <div className="space-y-2">
                <Label className="text-sm font-normal text-[#6B7280]">
                  Participation Token
                </Label>
                <Controller
                  name="financials.participationToken"
                  control={control}
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={(value) => {
                        field.onChange(value);
                        const selectedToken = supportedTokens.find(
                          (token) => token.id === value,
                        );
                        if (selectedToken) {
                          form.setValue(
                            "financials.participationTokenDecimals",
                            selectedToken.decimals,
                          );
                          form.setValue(
                            "financials.participationTokenSymbol",
                            selectedToken.symbol,
                          );
                        }
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select token">
                          {(() => {
                            const token = supportedTokens.find(
                              (t) => t.id === field.value,
                            );
                            return token ? (
                              <div className="flex items-center gap-2">
                                <TokenIcon token={token} size={20} />
                                {token.symbol}
                              </div>
                            ) : (
                              "Select token"
                            );
                          })()}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {supportedTokens.map((token) => (
                          <SelectItem key={token.id} value={token.id}>
                            <div className="flex items-center gap-2">
                              <TokenIcon token={token} size={16} />
                              {token.symbol}
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                {errors.financials?.participationToken && (
                  <p className="text-sm text-red-500">
                    {errors.financials.participationToken.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-normal text-[#6B7280]">
                  Participant Contribution
                </Label>
                <Controller
                  name="financials.participationContributionAmount"
                  control={control}
                  render={({ field }) => (
                    <Input
                      {...field}
                      type="number"
                      placeholder="# of Tokens"
                      min="0"
                      step="any"
                    />
                  )}
                />
                {errors.financials?.participationContributionAmount && (
                  <p className="text-sm text-red-500">
                    {errors.financials.participationContributionAmount.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-normal text-[#6B7280]">
                  Initiator Token
                </Label>
                <Controller
                  name="financials.initiatorToken"
                  control={control}
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={(value) => {
                        field.onChange(value);
                        const selectedToken = supportedTokens.find(
                          (token) => token.id === value,
                        );
                        if (selectedToken) {
                          form.setValue(
                            "financials.initiatorTokenDecimals",
                            selectedToken.decimals,
                          );
                          form.setValue(
                            "financials.initiatorTokenSymbol",
                            selectedToken.symbol,
                          );
                        }
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select token">
                          {(() => {
                            const token = supportedTokens.find(
                              (t) => t.id === field.value,
                            );
                            return token ? (
                              <div className="flex items-center gap-2">
                                <TokenIcon token={token} size={20} />
                                {token.symbol}
                              </div>
                            ) : (
                              "Select token"
                            );
                          })()}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {supportedTokens.map((token) => (
                          <SelectItem key={token.id} value={token.id}>
                            <div className="flex items-center gap-2">
                              <TokenIcon token={token} size={16} />
                              {token.symbol}
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                {errors.financials?.initiatorToken && (
                  <p className="text-sm text-red-500">
                    {errors.financials.initiatorToken.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-normal text-[#6B7280]">
                  Initiator Contribution
                </Label>
                <Controller
                  name="financials.initiatorContribution"
                  control={control}
                  render={({ field }) => (
                    <Input
                      {...field}
                      type="number"
                      placeholder="# of Tokens"
                      min="0"
                      step="any"
                    />
                  )}
                />
                {errors.financials?.initiatorContribution && (
                  <p className="text-sm text-red-500">
                    {errors.financials.initiatorContribution.message}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
};
