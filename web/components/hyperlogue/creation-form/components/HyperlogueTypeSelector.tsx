/**
 * HyperlogueTypeSelector Component
 *
 * Extracted from HyperlogueCreationForm.tsx with ZERO modifications
 * Preserves exact styling, behavior, and functionality
 */

import React from "react";
import { Controller, Control } from "react-hook-form";
import { Label } from "@/components/ui/label";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { CircleHelp } from "lucide-react";
import { cn } from "@/app/lib/utils";
import { HyperlogueCategory } from "@/app/lib/constants";
import { HyperlogueFormData } from "@/app/lib/types/hyperlogue";
import { DBUser } from "@/app/types/user";

interface HyperlogueTypeSelectorProps {
  control: Control<HyperlogueFormData>;
  settings: any;
  currentUser?: DBUser | null;
}

export const HyperlogueTypeSelector: React.FC<HyperlogueTypeSelectorProps> = ({
  control,
  settings,
  currentUser,
}) => {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Label className="text-2xl font-semibold">
          Select Type <span className="text-red-500">*</span>
        </Label>
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger>
              <CircleHelp className="h-4 w-4 text-gray-500" />
            </TooltipTrigger>
            <TooltipContent>
              <p>Choose the type of hyperlogue you want to create</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>

      <Controller
        name="hyperlogueType"
        control={control}
        render={({ field }) => (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Crowdfund Card */}
            <div
              className={cn(
                "border-2 rounded-lg p-4 cursor-pointer transition-all",
                field.value === HyperlogueCategory.CROWDFUND
                  ? "border-gray-900 bg-gray-100"
                  : "border-gray-300 bg-white hover:border-gray-400",
              )}
              onClick={() => field.onChange(HyperlogueCategory.CROWDFUND)}
            >
              <h3 className="text-lg font-semibold mb-2">Crowdfund</h3>
              <p className="text-sm text-gray-500">
                Participants contribute tokens with variable amounts and an
                initiator commission applies.
              </p>
            </div>

            {/* Token Exchange Card - Show based on user permissions */}
            {(settings?.tokenExchangeEnabledForAll ||
              (settings?.tokenExchangeEnabledForWhitelisted &&
                currentUser?.tokenExchangeWhitelisted)) && (
              <div
                className={cn(
                  "border-2 rounded-lg p-4 cursor-pointer transition-all",
                  field.value === "token_exchange"
                    ? "border-gray-900 bg-gray-100"
                    : "border-gray-300 bg-white hover:border-gray-400",
                )}
                onClick={() =>
                  field.onChange(HyperlogueCategory.TOKEN_EXCHANGE)
                }
              >
                <h3 className="text-lg font-semibold mb-2">Token Exchange</h3>
                <p className="text-sm text-gray-500">
                  Fixed token amounts with different tokens for participants and
                  initiators.
                </p>
              </div>
            )}

            {/* Free Participation Card - disabled for the beta

              <div
                className={cn(
                  "border-2 rounded-lg p-4 cursor-pointer transition-all",
                  field.value === HyperlogueCategory.FREE
                    ? "border-gray-900 bg-gray-100"
                    : "border-gray-300 bg-white hover:border-gray-400",
                )}
                onClick={() => field.onChange(HyperlogueCategory.FREE)}
              >
                <h3 className="text-lg font-semibold mb-2">Free Participation</h3>
                <p className="text-sm text-gray-500">
                  No financial contributions required from participants or
                  initiators.
                </p>
              </div>
            */}
          </div>
        )}
      />
    </div>
  );
};
