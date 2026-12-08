/**
 * LicensesSection Component
 *
 * Extracted from HyperlogueCreationForm.tsx with ZERO modifications
 * Handles the licenses selection section (currently hidden)
 */

import React from "react";
import { Controller, Control, FieldErrors } from "react-hook-form";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { CircleHelp } from "lucide-react";
import { HyperlogueFormData, licenseOptions } from "@/app/lib/types/hyperlogue";

interface LicensesSectionProps {
  control: Control<HyperlogueFormData>;
  errors: FieldErrors<HyperlogueFormData>;
}

export const LicensesSection: React.FC<LicensesSectionProps> = ({
  control,
  errors,
}) => {
  return (
    <div className="space-y-4 hidden">
      <div className="flex items-center gap-2">
        <Label className="text-2xl font-semibold">
          License
          <span className="text-red-500">*</span>
        </Label>
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger>
              <CircleHelp className="h-4 w-4 text-gray-500" />
            </TooltipTrigger>
            <TooltipContent>
              <p>Select applicable licenses</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>

      <Controller
        name="licenses"
        control={control}
        render={({ field }) => (
          <div className="space-y-2">
            {licenseOptions.map((license) => (
              <div key={license.id} className="flex items-start space-x-2">
                <Checkbox
                  checked={field.value.includes(license.id)}
                  onCheckedChange={(checked) => {
                    const newValue = checked
                      ? [...field.value, license.id]
                      : field.value.filter((id) => id !== license.id);
                    field.onChange(newValue);
                  }}
                />
                <div className="grid gap-1.5 leading-none">
                  <Label className="text-sm">{license.title}</Label>
                  <p className="text-xs text-gray-500">{license.description}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      />
      {errors.licenses && (
        <p className="text-sm text-red-500">{errors.licenses.message}</p>
      )}
    </div>
  );
};
