/**
 * ParticipantSection Component
 *
 * Extracted from HyperlogueCreationForm.tsx with ZERO modifications
 * Handles the 2x2 grid for participation settings
 */

import React from "react";
import { UseFormReturn, UseFormRegister, FieldErrors } from "react-hook-form";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { CircleHelp } from "lucide-react";
import { cn } from "@/app/lib/utils";
import { HyperlogueFormData } from "@/app/lib/types/hyperlogue";
import { getMinimumMaxParticipantsForType, getMinimumMinParticipantsForType } from "../utils";

interface ParticipantSectionProps {
  form: UseFormReturn<HyperlogueFormData>;
  register: UseFormRegister<HyperlogueFormData>;
  errors: FieldErrors<HyperlogueFormData>;
  minimumMaxParticipants: { funded: number; unfunded: number; tokenExchange: number };
  minParticipantsSettings: { funded: number; unfunded: number; tokenExchange: number };
  hasAgreedToLicense: boolean;
  handleLicenseClick: (e: React.MouseEvent) => void;
}

export const ParticipantSection: React.FC<ParticipantSectionProps> = ({
  form,
  register,
  errors,
  minimumMaxParticipants,
  minParticipantsSettings,
  hasAgreedToLicense,
  handleLicenseClick,
}) => {
  const hyperlogueType = form.watch("hyperlogueType");
  const typeSpecificMinimum = getMinimumMaxParticipantsForType(minimumMaxParticipants, hyperlogueType);
  const minParticipantsFloor = getMinimumMinParticipantsForType(minParticipantsSettings, hyperlogueType);

  // Provide user-friendly type names for error messages
  const getTypeDisplayName = (type: string) => {
    switch (type) {
      case "crowdfund":
        return "Crowdfunded";
      case "token_exchange":
        return "Token Exchange";
      case "free":
        return "Free";
      default:
        return type;
    }
  };
  return (
    <div className="space-y-4">
      <h3 className="text-2xl font-semibold">
        Participation <span className="text-red-500">*</span>
      </h3>

      {/* 2x2 Grid Layout */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:w-4/5">
        {/* Top Left: Minimum Participants */}
        <div className="space-y-2">
          <div className="flex items-center space-x-2">
            <Label className="text-sm font-normal text-[#6B7280]">
              Minimum Number of Participants{" "}
              <span className="text-red-500">*</span>
            </Label>
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger>
                  <CircleHelp className="h-4 w-4 text-gray-500" />
                </TooltipTrigger>
                <TooltipContent className="">
                  <p>
                    Specify the minimum number of participants required
                    (Minimum: {minParticipantsFloor})
                  </p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
          <div className="relative">
            <Input
              showSpinButtons={true}
              type="number"
              min={minParticipantsFloor}
              max={100}
              {...register("minParticipants", {
                valueAsNumber: true,
                min: {
                  value: minParticipantsFloor,
                  message: `Minimum number of participants is ${minParticipantsFloor}`,
                },
                max: {
                  value: 100,
                  message: "Maximum number of participants is 100",
                },
              })}
              className={cn(
                errors.minParticipants ? "border-red-500" : "",
                "[&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none",
                "[-moz-appearance:textfield]",
                "relative",
              )}
              style={{
                WebkitAppearance: "none",
                MozAppearance: "textfield",
              }}
            />
          </div>
          {errors.minParticipants && (
            <p className="text-sm text-red-500">
              {errors.minParticipants.message}
            </p>
          )}
        </div>

        {/* Top Right: Participation Agreement */}
        <div className="space-y-2">
          <Label className="flex items-center text-sm font-normal text-[#6B7280]">
            Participation Agreement
          </Label>
          <div className="flex items-center space-x-2 border-2 border-black p-3 rounded-lg">
            <Checkbox
              id="cc-license"
              checked={hasAgreedToLicense}
              onClick={handleLicenseClick}
            />
            <Label
              htmlFor="cc-license"
              className="text-sm leading-none cursor-pointer font-bold"
              onClick={handleLicenseClick}
            >
              Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International
            </Label>
          </div>
        </div>

        {/* Bottom Left: Maximum Participants */}
        <div className="space-y-2">
          <div className="flex items-center space-x-2">
            <Label className="text-sm font-normal text-[#6B7280]">
              Maximum Number of Participants
              <span className="text-red-500">*</span>
            </Label>
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger>
                  <CircleHelp className="h-4 w-4 text-gray-500" />
                </TooltipTrigger>
                <TooltipContent className="">
                  <p>Specify the maximum number of participants allowed (Minimum for {getTypeDisplayName(hyperlogueType)}: {typeSpecificMinimum})</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
          <div className="relative">
            <Input
              showSpinButtons={true}
              type="number"
              min={typeSpecificMinimum}
              max={100}
              {...register("maxParticipants", {
                valueAsNumber: true,
                min: {
                  value: typeSpecificMinimum,
                  message: `Minimum number of participants is ${typeSpecificMinimum}`,
                },
                max: {
                  value: 100,
                  message: "Maximum number of participants is 100",
                },
                validate: {
                  greaterThanMin: (value) => {
                    const minValue = form.getValues("minParticipants");
                    if (value <= minValue) {
                      return "Maximum participants must be greater than minimum participants";
                    }
                    return true;
                  },
                  meetsTypeMinimum: (value) => {
                    const currentType = form.getValues("hyperlogueType");
                    const currentMinimum = getMinimumMaxParticipantsForType(minimumMaxParticipants, currentType);
                    if (value < currentMinimum) {
                      return `${getTypeDisplayName(currentType)} hyperlogues require at least ${currentMinimum} participants`;
                    }
                    return true;
                  },
                },
              })}
              className={cn(
                errors.maxParticipants ? "border-red-500" : "",
                "[&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none",
                "[-moz-appearance:textfield]",
                "relative",
              )}
              style={{
                WebkitAppearance: "none",
                MozAppearance: "textfield",
              }}
            />
          </div>
          {errors.maxParticipants && (
            <p className="text-sm text-red-500">
              {errors.maxParticipants.message || "Invalid maximum participants"}
            </p>
          )}
        </div>

        {/* Bottom Right: Matches to Evaluate */}
        <div className="space-y-2">
          <div className="flex items-center space-x-2">
            <Label className="text-sm font-normal text-[#6B7280]">
              Maximum Number of Matches to Evaluate{" "}
              <span className="text-red-500">*</span>
            </Label>
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger>
                  <CircleHelp className="h-4 w-4 text-gray-500" />
                </TooltipTrigger>
                <TooltipContent>
                  <p>
                    Specify the number of matches that need evaluation (Minimum:
                    3, Maximum: 10)
                  </p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
          <Input
            type="number"
            min={3}
            max={10}
            {...register("matchesToEvaluate", {
              valueAsNumber: true,
              min: {
                value: 3,
                message: "Minimum number of matches to evaluate is 3",
              },
              max: {
                value: 10,
                message: "Maximum number of matches to evaluate is 10",
              },
              onChange: () => form.trigger("matchesToEvaluate"),
            })}
            className={cn(
              errors.matchesToEvaluate ? "border-red-500" : "",
              "[&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none",
              "[-moz-appearance:textfield]",
            )}
            style={{
              WebkitAppearance: "none",
              MozAppearance: "textfield",
            }}
          />
          {errors.matchesToEvaluate && (
            <p className="text-sm text-red-500">
              {errors.matchesToEvaluate.message}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
