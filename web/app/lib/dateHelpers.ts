// utils/dateHelpers.ts
import {
  format,
  formatDistance,
  isAfter,
  isBefore,
  parseISO,
  differenceInDays,
  differenceInHours,
  differenceInMinutes,
  addMinutes,
  formatISO,
  startOfDay,
  endOfDay,
  isValid,
  parse,
} from "date-fns";
import { enUS } from "date-fns/locale";
import { TIME_SCALE_MINUTES, DEFAULT_HOUR_OFFSET } from "@/app/lib/constants";

export const dateUtils = {
  /**
   * Converts a date string to UTC Date object
   */
  toUTC: (dateString: string): Date => {
    try {
      const date = parseISO(dateString);
      return new Date(
        Date.UTC(
          date.getFullYear(),
          date.getMonth(),
          date.getDate(),
          date.getHours(),
          date.getMinutes(),
          date.getSeconds(),
          date.getMilliseconds()
        )
      );
    } catch (error) {
      console.error("Error converting to UTC:", error);
      return new Date(dateString);
    }
  },

  /**
   * Formats a date for display
   */
  formatDate: (date: Date, formatStr: string = "PPpp"): string => {
    try {
      return format(date, formatStr, { locale: enUS });
    } catch (error) {
      console.error("Error formatting date:", error);
      return date.toISOString();
    }
  },

  /**
   * Checks if a date is in the past
   */
  isPast: (date: Date): boolean => {
    return isBefore(date, new Date());
  },

  /**
   * Gets time remaining until a date in a human-readable format
   */
  getTimeRemaining: (date: Date): string => {
    const now = new Date();

    if (isBefore(date, now)) {
      return "Past date";
    }

    const days = differenceInDays(date, now);
    if (days > 0) {
      return formatDistance(date, now, {
        addSuffix: true,
        locale: enUS,
      });
    }

    const hours = differenceInHours(date, now);
    if (hours > 0) {
      return `${hours} hour${hours === 1 ? "" : "s"} remaining`;
    }

    const minutes = differenceInMinutes(date, now);
    return `${minutes} minute${minutes === 1 ? "" : "s"} remaining`;
  },

  /**
   * Format for database storage (ISO string without timezone)
   */
  toISOString: (date: Date): string => {
    return formatISO(date, { format: "extended" });
  },

  /**
   * Parse ISO string to Date object
   */
  parseDate: (dateString: string): Date => {
    try {
      return parseISO(dateString);
    } catch (error) {
      console.error("Error parsing date:", error);
      return new Date(dateString);
    }
  },

  /**
   * Compare two dates
   */
  compareDates: (date1: Date, date2: Date): number => {
    if (isAfter(date1, date2)) return 1;
    if (isBefore(date1, date2)) return -1;
    return 0;
  },

  /**
   * Common format patterns
   */
  formatPatterns: {
    full: "PPpp", // 'Apr 29, 2023, 14:30:00'
    date: "PP", // 'Apr 29, 2023'
    time: "pp", // '14:30:00'
    dateTime: "Pp", // 'Apr 29, 2023, 14:30'
    compact: "P", // '04/29/2023'
    iso: "yyyy-MM-dd'T'HH:mm:ss.SSS", // ISO format
    database: "yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", // UTC format for database
  },

  /**
   * Check if date is valid
   */
  isValidDate: (date: any): boolean => {
    return date instanceof Date && isValid(date);
  },

  /**
   * Format date for database storage
   */
  formatForDatabase: (date: Date): string => {
    try {
      // Ensure UTC
      const utcDate = new Date(
        Date.UTC(
          date.getUTCFullYear(),
          date.getUTCMonth(),
          date.getUTCDate(),
          date.getUTCHours(),
          date.getUTCMinutes(),
          date.getUTCSeconds()
        )
      );
      return utcDate.toISOString();
    } catch (error) {
      console.error("Error formatting for database:", error);
      return date.toISOString();
    }
  },

  /**
   * Get start of day in UTC
   */
  startOfUTCDay: (date: Date): Date => {
    return startOfDay(
      new Date(
        Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
      )
    );
  },

  /**
   * Get end of day in UTC
   */
  endOfUTCDay: (date: Date): Date => {
    return endOfDay(
      new Date(
        Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
      )
    );
  },

  /**
   * Format relative time
   */
  formatRelative: (date: Date): string => {
    return formatDistance(date, new Date(), {
      addSuffix: true,
      locale: enUS,
    });
  },
};

/**
 * Interface for the duration breakdown
 */
interface Duration {
  days: number;
  hours: number;
  minutes: number;
}

/**
 * Formats a date string into a duration string showing days, hours, and minutes
 * @param {string} dateString - The date string to format
 * @returns {string} Formatted duration string in format "X days : Y hrs : Z min"
 * @throws {Error} If the date string is invalid
 */
const formatDuration = (dateString: string): string => {
  try {
    const date: Date = new Date(dateString);
    const now: Date = new Date();

    if (isNaN(date.getTime())) {
      throw new Error("Invalid date string provided");
    }

    // Check if the date is in the past
    if (isBefore(date, now)) {
      return "Expired";
    }

    // Calculate total differences for future dates
    const totalMinutes: number = differenceInMinutes(date, now);
    const totalHours: number = differenceInHours(date, now);
    const totalDays: number = differenceInDays(date, now);

    // Calculate remaining hours and minutes
    const duration: Duration = {
      days: totalDays,
      hours: totalHours % 24,
      minutes: totalMinutes % 60,
    };

    return `${duration.days} days : ${duration.hours} hrs : ${duration.minutes} min`;
  } catch (error) {
    if (error instanceof Error) {
      console.error("Error formatting duration:", error.message);
    }
    return "Invalid date format";
  }
};

/**
 * Type guard to check if a string is a valid date string
 * @param {string} dateString - The string to check
 * @returns {boolean} Whether the string is a valid date
 */
const isValidDateString = (dateString: string): boolean => {
  const date = new Date(dateString);
  return !isNaN(date.getTime());
};

export { formatDuration, isValidDateString, type Duration };

/**
 * Formats a date into "MM/DD-YYYY" format
 * @param {Date | string} date - Date object or date string to format
 * @returns {string} Formatted date string or error message
 */
export const formatCustomDate = (date: Date | string): string => {
  try {
    // If input is string, convert to Date object
    const dateObject = typeof date === "string" ? new Date(date) : date;

    // Check if date is valid
    if (!isValid(dateObject)) {
      throw new Error("Invalid date provided");
    }

    // Format the date to "MM/DD-YYYY"
    return format(dateObject, "MM/dd-yyyy");
  } catch (error) {
    console.error("Error formatting date:", error);
    return "Invalid date";
  }
};

/**
 * Parses a string in "MM/DD-YYYY" format back to a Date object
 * @param {string} dateString - Date string in "MM/DD-YYYY" format
 * @returns {Date | null} Date object or null if invalid
 */
export const parseCustomDate = (dateString: string): Date | null => {
  try {
    const parsedDate = parse(dateString, "MM/dd-yyyy", new Date());
    return isValid(parsedDate) ? parsedDate : null;
  } catch {
    return null;
  }
};

/**
 * Type guard to check if a string matches the "MM/DD-YYYY" format
 * @param {string} dateString - String to check
 * @returns {boolean} Whether the string matches the format
 */
export const isCustomDateFormat = (dateString: string): boolean => {
  const dateFormatRegex = /^(0[1-9]|1[0-2])\/(0[1-9]|[12]\d|3[01])-\d{4}$/;
  return dateFormatRegex.test(dateString);
};

/**
 * Formats a date into "D MMMM YYYY" format (e.g., "6 October 2024")
 * @param date - Date object or ISO string or timestamp
 * @returns formatted date string
 */
export const formatToFullDate = (date: Date | string | number): string => {
  try {
    const dateObject =
      typeof date === "string" || typeof date === "number"
        ? new Date(date)
        : date;

    // Formats date as "D MMMM YYYY" where D is date without leading zero
    return format(dateObject, "d MMMM yyyy");
  } catch (error) {
    console.error("Error formatting date:", error);
    return "Invalid date";
  }
};

/**
 * Formats a date into "h:mma" format (e.g., "10:30pm")
 * @param date - Date object or ISO string or timestamp
 * @returns formatted time string in 12-hour format with lowercase am/pm
 */
export const formatToTime = (date: Date | string | number): string => {
  try {
    const dateObject =
      typeof date === "string" || typeof date === "number"
        ? new Date(date)
        : date;

    // Format using "h:mma" then convert AM/PM to lowercase
    return format(dateObject, "h:mma").toLowerCase();
  } catch (error) {
    console.error("Error formatting time:", error);
    return "Invalid time";
  }
};

export const getInitialScheduleTimes = (baseDate: Date) => {
  try {
    if (!(baseDate instanceof Date) || isNaN(baseDate.getTime())) {
      throw new Error("Invalid base date provided");
    }

    // Helper function to create dates with proper time offsets
    const createTimeSlot = (hoursToAdd: number) => {
      // Create a new date instance to avoid modifying the original
      const newDateTime = new Date(baseDate.getTime() + hoursToAdd * 60 * 60 * 1000);

      // Round minutes to nearest TIME_SCALE
      const currentMinutes = newDateTime.getMinutes();
      const roundedMinutes = Math.ceil(currentMinutes / TIME_SCALE_MINUTES) * TIME_SCALE_MINUTES;

      // Handle minute rollover
      if (roundedMinutes === 60) {
        newDateTime.setHours(newDateTime.getHours() + 1);
        newDateTime.setMinutes(0);
      } else {
        newDateTime.setMinutes(roundedMinutes);
      }

      // Set seconds and milliseconds to 0 for consistency
      newDateTime.setSeconds(0);
      newDateTime.setMilliseconds(0);

      return {
        date: newDateTime,
        time: newDateTime
      };
    };

    // Create sequentially ordered schedule times
    const schedule = {
      submissionPeriod: createTimeSlot(0),
      evaluationStart: createTimeSlot(DEFAULT_HOUR_OFFSET),
      evaluationEnd: createTimeSlot(DEFAULT_HOUR_OFFSET * 2),
      insightPublishing: createTimeSlot(DEFAULT_HOUR_OFFSET * 3),
      tokenRedemption: createTimeSlot(DEFAULT_HOUR_OFFSET * 4)
    };

    return schedule;
  } catch (error) {
    console.error("Error in getInitialScheduleTimes:", error);
    throw error;
  }
};
