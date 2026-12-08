/**
 * Logging utilities for Hyperlogue creation form
 *
 * Provides consistent, prefixed logging for the form with different log levels.
 * This helps with debugging form state changes, validation issues, and user actions.
 */

export interface LogData {
  [key: string]: any;
}

/**
 * Logger utility for consistent logging across the hyperlogue creation form
 */
export const createFormLogger = (prefix: string = "Hyperlogue Form") => ({
  /**
   * Log informational messages
   * @param message - The message to log
   * @param data - Optional additional data to log
   */
  info: (message: string, data?: LogData) => {
    console.log(`[${prefix}] ${message}`, data ? data : "");
  },

  /**
   * Log error messages
   * @param message - The error message to log
   * @param error - The error object or additional data
   */
  error: (message: string, error: any) => {
    console.error(`[${prefix} Error] ${message}:`, error);
  },

  /**
   * Log warning messages
   * @param message - The warning message to log
   * @param data - Optional additional data to log
   */
  warn: (message: string, data?: LogData) => {
    console.warn(`[${prefix} Warning] ${message}`, data ? data : "");
  },

  /**
   * Log debug messages (only in development)
   * @param message - The debug message to log
   * @param data - Optional additional data to log
   */
  debug: (message: string, data?: LogData) => {
    if (process.env.NODE_ENV === "development") {
      console.debug(`[${prefix} Debug] ${message}`, data ? data : "");
    }
  },
});

// Default logger instance for the form
export const logger = createFormLogger();

// Specialized loggers for different aspects of the form
export const scheduleLogger = createFormLogger("Schedule Manager");
export const participantLogger = createFormLogger("Participant Calculator");
export const contractLogger = createFormLogger("Contract Validator");
export const transactionLogger = createFormLogger("Transaction Preparer");
