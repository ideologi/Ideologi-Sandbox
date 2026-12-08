/**
 * Schedule-related utility functions for Hyperlogue creation form
 *
 * These utilities handle date/time combinations, schedule cascading logic,
 * and timestamp calculations without any side effects.
 */

import { Schedule } from "@/app/lib/types/hyperlogue";

/**
 * Combines a date and time into a Unix timestamp
 * @param date - The date component
 * @param time - The time component
 * @returns Unix timestamp in seconds, or 0 if either date or time is invalid
 */
export const combineDateTime = (date: Date, time: Date): number => {
  if (!date || !time) return 0;
  const combined = new Date(date);
  combined.setHours(time.getHours());
  combined.setMinutes(time.getMinutes());
  combined.setSeconds(0);
  combined.setMilliseconds(0);

  return Math.floor(combined.getTime() / 1000);
};

/**
 * Combines date and time into a Unix timestamp (alternative implementation)
 * @param date - The date component
 * @param time - The time component
 * @returns Unix timestamp in seconds
 */
export const combineToTimestamp = (date: Date, time: Date): number => {
  const combined = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    time.getHours(),
    time.getMinutes(),
    time.getSeconds(),
  );
  return Math.floor(combined.getTime() / 1000);
};

/**
 * Enforces cascading schedule updates - when a schedule field is updated,
 * all subsequent fields are updated to the same time
 * @param currentSchedule - The current schedule state
 * @param updatedType - The schedule field that was updated
 * @returns Updated schedule with cascading applied
 */
export const enforceScheduleCascading = (
  currentSchedule: Schedule,
  updatedType: keyof Schedule,
): Schedule => {
  const scheduleOrder: (keyof Schedule)[] = [
    "submissionPeriod",
    "evaluationStart",
    "evaluationEnd",
    "insightPublishing",
    "tokenRedemption",
  ];

  const newSchedule = { ...currentSchedule };
  const updatedIndex = scheduleOrder.indexOf(updatedType);

  // If updating a schedule other than the last one, update ALL subsequent schedules to the same time
  if (updatedIndex < scheduleOrder.length - 1) {
    const scheduleField = currentSchedule[updatedType];
    if (!scheduleField) return currentSchedule; // Skip if field is undefined

    const updatedDateTime = new Date(scheduleField.date);
    updatedDateTime.setHours(scheduleField.time.getHours());
    updatedDateTime.setMinutes(scheduleField.time.getMinutes());

    // Update ALL subsequent schedules to the same time, regardless of their current values
    for (let i = updatedIndex + 1; i < scheduleOrder.length; i++) {
      const nextType = scheduleOrder[i];
      const nextScheduleField = currentSchedule[nextType];
      if (!nextScheduleField) continue; // Skip if field is undefined

      // Create a new Date object to avoid reference issues
      const adjustedDateTime = new Date(updatedDateTime);

      // Update both date and time to match the updated field
      newSchedule[nextType] = {
        date: adjustedDateTime,
        time: adjustedDateTime,
      };
    }
  }

  return newSchedule;
};

/**
 * Creates a new schedule with updated date/time for a specific field,
 * applying cascading logic to subsequent fields
 * @param currentSchedule - The current schedule state
 * @param scheduleType - The schedule field to update
 * @param newDateTime - The new date/time to set
 * @returns Updated schedule with the new time and cascading applied
 */
export const updateScheduleWithCascading = (
  currentSchedule: Schedule,
  scheduleType: keyof Schedule,
  newDateTime: Date,
): Schedule => {
  let newSchedule = { ...currentSchedule };

  // Update the specific schedule field
  newSchedule[scheduleType] = {
    date: newDateTime,
    time: newDateTime,
  };

  // Apply cascading logic
  newSchedule = enforceScheduleCascading(newSchedule, scheduleType);

  return newSchedule;
};
