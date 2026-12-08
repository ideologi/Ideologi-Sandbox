/**
 * Custom hook for managing schedule-related logic and form updates
 *
 * This hook handles:
 * - Schedule field time changes with cascading
 * - Initial schedule setup
 * - Schedule validation and updates
 */

import { useEffect } from "react";
import { UseFormReturn } from "react-hook-form";
import { getInitialScheduleTimes } from "@/app/lib/dateHelpers";
import {
  createDateWithTime,
  updateScheduleWithCascading,
  getMaxDate,
  scheduleLogger,
} from "../utils";
import { HyperlogueFormData, Schedule } from "@/app/lib/types/hyperlogue";

interface UseScheduleManagementParams {
  form: UseFormReturn<HyperlogueFormData>;
  minDateTime: Date;
  storedFormData: Partial<HyperlogueFormData> | null;
  updateFormData: (data: HyperlogueFormData) => void;
}

interface UseScheduleManagementReturn {
  handleTimeChange: (date: Date, scheduleType: keyof Schedule) => void;
}

export const useScheduleManagement = ({
  form,
  minDateTime,
  storedFormData,
  updateFormData,
}: UseScheduleManagementParams): UseScheduleManagementReturn => {
  // Calculate the initial schedule times based on bufferTimeHours
  useEffect(() => {
    // Only initialize if there's no stored form data
    if (!storedFormData?.schedule) {
      const initialDate = getMaxDate(new Date(), minDateTime);
      const updatedSchedule = getInitialScheduleTimes(initialDate);

      // Update the store with the new schedule
      updateFormData({ schedule: updatedSchedule } as HyperlogueFormData);

      scheduleLogger.info("Initialized default schedule", {
        initialDate: initialDate.toISOString(),
        scheduleCount: Object.keys(updatedSchedule).length,
      });
    }
  }, []); // Only run once on mount

  const handleTimeChange = (date: Date, scheduleType: keyof Schedule) => {
    if (!date) {
      scheduleLogger.warn("Received invalid date for schedule update", {
        scheduleType,
      });
      return;
    }

    const currentSchedule = form.getValues().schedule;
    const scheduleField = currentSchedule[scheduleType];

    if (!scheduleField) {
      scheduleLogger.warn("Schedule field not found", { scheduleType });
      return;
    }

    // Create new date with updated time
    const newDateTime = createDateWithTime(scheduleField.date, date);

    // Update schedule with cascading
    const newSchedule = updateScheduleWithCascading(
      currentSchedule,
      scheduleType,
      newDateTime,
    );

    // Update the form with the new schedule
    form.setValue("schedule", newSchedule, {
      shouldDirty: true,
      shouldTouch: true,
      shouldValidate: true,
    });

    scheduleLogger.info(`Updated ${scheduleType} schedule with cascading:`, {
      scheduleType,
      date: newDateTime.toISOString(),
      time: newDateTime.toLocaleTimeString(),
      timestamp: Math.floor(newDateTime.getTime() / 1000),
      cascadedFields: Object.keys(newSchedule).filter(
        (key) => key !== scheduleType,
      ),
    });
  };

  return {
    handleTimeChange,
  };
};
