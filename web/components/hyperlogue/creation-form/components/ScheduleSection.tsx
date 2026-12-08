/**
 * ScheduleSection Component
 *
 * Extracted from HyperlogueCreationForm.tsx with ZERO modifications
 * Handles the entire schedule section including all datetime pickers and cascading logic
 */

import React from "react";
import { Controller, Control, UseFormReturn, FieldErrors, UseFormWatch } from "react-hook-form";
import { Label } from "@/components/ui/label";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { CircleHelp } from "lucide-react";
import { DatePicker } from "@/app/ui/hyperlogues/date-picker";
import { TimePicker } from "@/app/ui/hyperlogues/TimePicker";
import { HyperlogueFormData, Schedule } from "@/app/lib/types/hyperlogue";
import {
  enforceScheduleCascading,
  logger
} from "../utils";

function offsetForType(
  offsets: { funded: number; unfunded: number; tokenExchange: number },
  hyperlogueType: string,
): number {
  if (hyperlogueType === "free") return offsets.unfunded;
  if (hyperlogueType === "token_exchange") return offsets.tokenExchange;
  return offsets.funded;
}

function formatOffset(seconds: number): string {
  if (seconds % 3600 === 0) {
    const hours = seconds / 3600;
    return hours === 1 ? "1 hour" : `${hours} hours`;
  }
  if (seconds % 60 === 0) {
    const minutes = seconds / 60;
    return minutes === 1 ? "1 minute" : `${minutes} minutes`;
  }
  return seconds === 1 ? "1 second" : `${seconds} seconds`;
}

interface ScheduleSectionProps {
  control: Control<HyperlogueFormData>;
  form: UseFormReturn<HyperlogueFormData>;
  errors: FieldErrors<HyperlogueFormData>;
  watch: UseFormWatch<HyperlogueFormData>;
  minDateTime: Date;
  submissionStartOffsets: {
    funded: number;
    unfunded: number;
    tokenExchange: number;
  } | null;
  submissionPeriodDate: Date;
  evaluationStartDate: Date;
  evaluationEndDate: Date;
  insightPublishingDate: Date;
  handleTimeChange: (date: Date, scheduleType: keyof Schedule) => void;
}

export const ScheduleSection: React.FC<ScheduleSectionProps> = ({
  control,
  form,
  errors,
  watch,
  minDateTime,
  submissionStartOffsets,
  submissionPeriodDate,
  evaluationStartDate,
  evaluationEndDate,
  insightPublishingDate,
  handleTimeChange,
}) => {
  const minOffsetSeconds = submissionStartOffsets
    ? offsetForType(submissionStartOffsets, watch("hyperlogueType"))
    : null;

  return (
    <div className="space-y-4">
      <h3 className="text-2xl font-semibold">Schedule</h3>

      {/* Submission Period */}
      <div className="space-y-2">
        <div className="flex items-center space-x-2">
          <Label className="text-sm font-normal text-[#6B7280]">
            Submission Deadline
          </Label>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger>
                <CircleHelp className="h-4 w-4 text-gray-500" />
              </TooltipTrigger>
              <TooltipContent>
                <p>
                  Specify the deadline for contributions.
                  {minOffsetSeconds ? ` Submissions can open no earlier than ${formatOffset(minOffsetSeconds)} after you create the Hyperlogue.` : ""}
                </p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Controller
            name="schedule.submissionPeriod.date"
            control={control}
            render={({ field }) => (
              <DatePicker
                date={field.value}
                onChange={(date) => {
                  // Handle the minimum date check first
                  if (date && date < minDateTime) {
                    logger.warn(
                      "Selected date is within buffer time, adjusting to minimum allowed time",
                    );
                    date = new Date(minDateTime);
                  }

                  field.onChange(date);

                  if (date) {
                    // Apply cascading logic for date changes
                    const currentSchedule = form.getValues().schedule;
                    let newSchedule = { ...currentSchedule };

                    // Preserve time component
                    const newDateTime = new Date(date);
                    newDateTime.setHours(
                      currentSchedule.submissionPeriod.time.getHours(),
                    );
                    newDateTime.setMinutes(
                      currentSchedule.submissionPeriod.time.getMinutes(),
                    );

                    // Update both date and time
                    newSchedule.submissionPeriod = {
                      date: newDateTime,
                      time: newDateTime,
                    };

                    // Apply cascading schedule logic
                    newSchedule = enforceScheduleCascading(
                      newSchedule,
                      "submissionPeriod",
                    );

                    // Update the form
                    form.setValue("schedule", newSchedule, {
                      shouldDirty: true,
                      shouldTouch: true,
                      shouldValidate: true,
                    });

                    logger.info(
                      `Updated submissionPeriod date with cascading effect:`,
                      {
                        newDateTime: newDateTime.toISOString(),
                      },
                    );
                  }
                }}
                minDate={minDateTime}
              />
            )}
          />
          <Controller
            name="schedule.submissionPeriod.time"
            control={control}
            render={({ field }) => (
              <TimePicker
                date={field.value}
                onChange={(date) => {
                  if (date && date < minDateTime) {
                    logger.warn(
                      "Selected time is within buffer time, adjusting to minimum allowed time",
                    );
                    date = new Date(minDateTime);
                  }
                  date && handleTimeChange(date, "submissionPeriod");
                }}
                scheduleType="submissionPeriod"
                // minTime={minDateTime}
              />
            )}
          />
        </div>
        {errors.schedule && (
          <p className="text-sm text-red-500">
            {errors.schedule.submissionPeriod?.root?.message}
          </p>
        )}
      </div>

      {/* Evaluation Start */}
      <div className="space-y-2">
        <div className="flex items-center space-x-2">
          <Label className="text-sm font-normal text-[#6B7280]">
            Start of Evaluation
          </Label>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger>
                <CircleHelp className="h-4 w-4 text-gray-500" />
              </TooltipTrigger>
              <TooltipContent>
                <p>Specify when the evaluation process begins</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Controller
            name="schedule.evaluationStart.date"
            control={control}
            render={({ field }) => (
              <DatePicker
                date={field.value}
                onChange={(date) => {
                  field.onChange(date);
                  if (date) {
                    // Apply cascading logic for date changes
                    const currentSchedule = form.getValues().schedule;
                    let newSchedule = { ...currentSchedule };

                    // Preserve time component
                    const newDateTime = new Date(date);
                    newDateTime.setHours(
                      currentSchedule.evaluationStart.time.getHours(),
                    );
                    newDateTime.setMinutes(
                      currentSchedule.evaluationStart.time.getMinutes(),
                    );

                    // Update both date and time
                    newSchedule.evaluationStart = {
                      date: newDateTime,
                      time: newDateTime,
                    };

                    // Apply cascading schedule logic
                    newSchedule = enforceScheduleCascading(
                      newSchedule,
                      "evaluationStart",
                    );

                    // Update the form
                    form.setValue("schedule", newSchedule, {
                      shouldDirty: true,
                      shouldTouch: true,
                      shouldValidate: true,
                    });
                  }
                }}
                minDate={submissionPeriodDate}
              />
            )}
          />
          <Controller
            name="schedule.evaluationStart.time"
            control={control}
            render={({ field }) => (
              <TimePicker
                date={field.value}
                onChange={(date) =>
                  date && handleTimeChange(date, "evaluationStart")
                }
                scheduleType="evaluationStart"
                // minTime={submissionPeriodTime}
              />
            )}
          />
        </div>
        {errors.schedule && (
          <p className="text-sm text-red-500">
            {errors.schedule.evaluationStart?.root?.message}
          </p>
        )}
      </div>

      {/* Evaluation End */}
      <div className="space-y-2">
        <div className="flex items-center space-x-2">
          <Label className="text-sm font-normal text-[#6B7280]">
            Evaluation Deadline
          </Label>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger>
                <CircleHelp className="h-4 w-4 text-gray-500" />
              </TooltipTrigger>
              <TooltipContent>
                <p>
                  Specify when the evaluation process is expected to
                  be completed
                </p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Controller
            name="schedule.evaluationEnd.date"
            control={control}
            render={({ field }) => (
              <DatePicker
                date={field.value}
                onChange={(date) => {
                  field.onChange(date);
                  if (date) {
                    // Apply cascading logic for date changes
                    const currentSchedule = form.getValues().schedule;
                    let newSchedule = { ...currentSchedule };

                    // Preserve time component
                    const newDateTime = new Date(date);
                    newDateTime.setHours(
                      currentSchedule.evaluationEnd.time.getHours(),
                    );
                    newDateTime.setMinutes(
                      currentSchedule.evaluationEnd.time.getMinutes(),
                    );

                    // Update both date and time
                    newSchedule.evaluationEnd = {
                      date: newDateTime,
                      time: newDateTime,
                    };

                    // Apply cascading schedule logic
                    newSchedule = enforceScheduleCascading(
                      newSchedule,
                      "evaluationEnd",
                    );

                    // Update the form
                    form.setValue("schedule", newSchedule, {
                      shouldDirty: true,
                      shouldTouch: true,
                      shouldValidate: true,
                    });
                  }
                }}
                minDate={evaluationStartDate}
              />
            )}
          />
          <Controller
            name="schedule.evaluationEnd.time"
            control={control}
            render={({ field }) => (
              <TimePicker
                date={field.value}
                onChange={(date) =>
                  date && handleTimeChange(date, "evaluationEnd")
                }
                scheduleType="evaluationEnd"
                // minTime={evaluationStartTime}
              />
            )}
          />
        </div>
        {errors.schedule && (
          <p className="text-sm text-red-500">
            {errors.schedule.evaluationEnd?.root?.message}
          </p>
        )}
      </div>

      {/* Insight Publishing */}
      <div className="space-y-2">
        <div className="flex items-center space-x-2">
          <Label className="text-sm font-normal text-[#6B7280]">
            Final Results
          </Label>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger>
                <CircleHelp className="h-4 w-4 text-gray-500" />
              </TooltipTrigger>
              <TooltipContent>
                <p>
                  Specify the date and time for insight publishing and
                  payout/redemption
                </p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Controller
            name="schedule.insightPublishing.date"
            control={control}
            render={({ field }) => (
              <DatePicker
                date={field.value}
                onChange={(date) => {
                  field.onChange(date);
                  if (date) {
                    // Apply cascading logic for date changes
                    const currentSchedule = form.getValues().schedule;
                    let newSchedule = { ...currentSchedule };

                    // Preserve time component
                    const newDateTime = new Date(date);
                    newDateTime.setHours(
                      currentSchedule.insightPublishing.time.getHours(),
                    );
                    newDateTime.setMinutes(
                      currentSchedule.insightPublishing.time.getMinutes(),
                    );

                    // Update both date and time
                    newSchedule.insightPublishing = {
                      date: newDateTime,
                      time: newDateTime,
                    };

                    // Apply cascading schedule logic
                    newSchedule = enforceScheduleCascading(
                      newSchedule,
                      "insightPublishing",
                    );

                    // Update the form
                    form.setValue("schedule", newSchedule, {
                      shouldDirty: true,
                      shouldTouch: true,
                      shouldValidate: true,
                    });
                  }
                }}
                minDate={evaluationEndDate}
              />
            )}
          />
          <Controller
            name="schedule.insightPublishing.time"
            control={control}
            render={({ field }) => (
              <TimePicker
                date={field.value}
                onChange={(date) =>
                  date && handleTimeChange(date, "insightPublishing")
                }
                scheduleType="insightPublishing"
                // minTime={evaluationEndTime}
              />
            )}
          />
        </div>
        {errors.schedule && (
          <p className="text-sm text-red-500">
            {errors.schedule.insightPublishing?.root?.message}
          </p>
        )}
      </div>

      {/* Token Redemption - Only for Token Exchange */}
      {watch("hyperlogueType") === "token_exchange" && (
        <div className="space-y-2">
          <div className="flex items-center space-x-2">
            <Label className="text-sm font-normal text-[#6B7280]">
              Token Redemption
            </Label>
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger>
                  <CircleHelp className="h-4 w-4 text-gray-500" />
                </TooltipTrigger>
                <TooltipContent>
                  <p>
                    Specify when tokens earned in the hyperlogue can
                    be redeemed
                  </p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
          <div className="flex gap-2">
            <Controller
              name="schedule.tokenRedemption.date"
              control={control}
              render={({ field }) => (
                <DatePicker
                  date={field.value}
                  onChange={(date) => {
                    if (date) {
                      field.onChange(date);
                      // Apply cascading logic for date changes
                      const currentSchedule = form.getValues().schedule;
                      let newSchedule = { ...currentSchedule };

                      // Preserve time component (fallback to now if undefined)
                      const currentTime =
                        currentSchedule.tokenRedemption?.time || new Date();
                      const newDateTime = new Date(date);
                      newDateTime.setHours(currentTime.getHours());
                      newDateTime.setMinutes(currentTime.getMinutes());
                      newDateTime.setSeconds(0);
                      newDateTime.setMilliseconds(0);

                      // Update both date and time
                      newSchedule.tokenRedemption = {
                        date: newDateTime,
                        time: newDateTime,
                      };

                      // Apply cascading schedule logic
                      newSchedule = enforceScheduleCascading(
                        newSchedule,
                        "tokenRedemption",
                      );

                      // Update the form
                      form.setValue("schedule", newSchedule, {
                        shouldDirty: true,
                        shouldTouch: true,
                        shouldValidate: true,
                      });
                    } else {
                      // If user clears date, clear the tokenRedemption field
                      const currentSchedule = form.getValues().schedule;
                      let newSchedule = { ...currentSchedule };
                      newSchedule.tokenRedemption = undefined as any;
                      form.setValue("schedule", newSchedule, {
                        shouldDirty: true,
                        shouldTouch: true,
                        shouldValidate: true,
                      });
                      field.onChange(undefined);
                    }
                  }}
                  minDate={insightPublishingDate}
                />
              )}
            />
            <Controller
              name="schedule.tokenRedemption.time"
              control={control}
              render={({ field }) => (
                <TimePicker
                  date={field.value}
                  onChange={(time) => {
                    if (time) {
                      // Use the common handler which updates both date and time
                      handleTimeChange(time, "tokenRedemption");
                    }
                  }}
                  scheduleType="tokenRedemption"
                />
              )}
            />
          </div>
          {errors.schedule?.tokenRedemption && (
            <p className="text-sm text-red-500">
              {errors.schedule.tokenRedemption?.root?.message}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
