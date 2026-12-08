/**
 * Date and time utility functions for Hyperlogue creation form
 *
 * These utilities handle date/time calculations, buffer time logic,
 * and minimum date/time constraints.
 */

/**
 * Calculates the minimum allowed date/time based on buffer hours
 * @param bufferTimeHours - Number of buffer hours (0 = use 2 minutes)
 * @param settingsBufferHours - Buffer hours from platform settings
 * @returns Minimum allowed date/time
 */
export const calculateMinDateTime = (
  bufferTimeHours: number = 0,
  settingsBufferHours?: number,
): Date => {
  const now = new Date();

  if (bufferTimeHours === 0) {
    // If buffer is 0, use current time + 2 minutes
    return new Date(now.getTime() + 2 * 60 * 1000);
  } else {
    // Otherwise use current time + buffer hours
    return new Date(
      now.getTime() + (settingsBufferHours || bufferTimeHours) * 60 * 60 * 1000,
    );
  }
};

/**
 * Formats a date for logging purposes with multiple representations
 * @param date - The date to format
 * @returns Object with different date representations
 */
export const formatDateForLogging = (date: Date) => ({
  formatted: date.toLocaleString(),
  timestamp: Math.floor(date.getTime() / 1000),
  iso: date.toISOString(),
});

/**
 * Creates a date with the same date but updated time
 * @param baseDate - The base date to use
 * @param timeSource - The date to extract time from
 * @returns New date with updated time
 */
export const createDateWithTime = (baseDate: Date, timeSource: Date): Date => {
  const newDate = new Date(baseDate);
  newDate.setHours(timeSource.getHours());
  newDate.setMinutes(timeSource.getMinutes());
  newDate.setSeconds(0);
  newDate.setMilliseconds(0);
  return newDate;
};

/**
 * Adds hours to a date
 * @param date - The base date
 * @param hours - Number of hours to add
 * @returns New date with added hours
 */
export const addHours = (date: Date, hours: number): Date => {
  return new Date(date.getTime() + hours * 60 * 60 * 1000);
};

/**
 * Gets the maximum of two dates
 * @param date1 - First date
 * @param date2 - Second date
 * @returns The later of the two dates
 */
export const getMaxDate = (date1: Date, date2: Date): Date => {
  return new Date(Math.max(date1.getTime(), date2.getTime()));
};
