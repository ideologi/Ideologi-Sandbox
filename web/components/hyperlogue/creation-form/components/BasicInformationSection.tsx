/**
 * BasicInformationSection Component
 *
 * Extracted from HyperlogueCreationForm.tsx with ZERO modifications
 * Handles the inquest title and description fields only
 */

import React from "react";
import {
  Controller,
  Control,
  UseFormRegister,
  FieldErrors,
} from "react-hook-form";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { CircleHelp } from "lucide-react";
import { HyperlogueFormData } from "@/app/lib/types/hyperlogue";
import RichTextEditor from "@/components/editor/RichTextEditor";

interface BasicInformationSectionProps {
  control: Control<HyperlogueFormData>;
  register: UseFormRegister<HyperlogueFormData>;
  errors: FieldErrors<HyperlogueFormData>;
}

export const BasicInformationSection: React.FC<
  BasicInformationSectionProps
> = ({ control, register, errors }) => {
  return (
    <>
      {/* Inquest Section */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Label htmlFor="inquest" className=" text-2xl font-semibold">
            Inquest <span className="text-red-500">*</span>
          </Label>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger>
                <CircleHelp className="h-4 w-4 text-gray-500" />
              </TooltipTrigger>
              <TooltipContent>
                <p>Enter your inquest question or topic</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
        <Label className="text-sm font-normal text-[#6B7280]">
          Give a meaningful title to your inquest
        </Label>
        <Input
          id="inquest"
          {...register("inquest")}
          className={errors.inquest ? "border-red-500 max-w-6xl" : "max-w-6xl"}
        />
        {errors.inquest && (
          <p className="text-sm max-w-6xl text-red-500">
            {errors.inquest.message}
          </p>
        )}
      </div>

      {/* Description Section */}
      <div className="space-y-2">
        <Label htmlFor="description" className="text-2xl font-semibold">
          Description <span className="text-red-500">*</span>
        </Label>
        <Controller
          name="description"
          control={control}
          render={({ field }) => (
            <RichTextEditor value={field.value || ""} onChange={field.onChange} />
          )}
        />
        {errors.description && (
          <p className="text-sm text-red-500">{errors.description.message}</p>
        )}
      </div>
    </>
  );
};
