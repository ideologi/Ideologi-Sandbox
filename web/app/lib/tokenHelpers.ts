import { formatUnits, parseUnits } from "viem";

export const tokenUtils = {
  /**
   * Convert blockchain amount to human readable format
   */
  formatAmount: (amount: string, decimals: number = 18): string => {
    try {
      return formatUnits(BigInt(amount), decimals);
    } catch (error) {
      console.error("Error formatting amount:", error);
      return "0";
    }
  },

  /**
   * Convert human readable amount to blockchain format
   */
  parseAmount: (amount: string, decimals: number = 18): string => {
    try {
      return parseUnits(amount, decimals).toString();
    } catch (error) {
      console.error("Error parsing amount:", error);
      return "0";
    }
  },

  /**
   * Format amount with symbol
   */
  formatAmountWithSymbol: (
    amount: string,
    decimals: number,
    symbol: string
  ): string => {
    return `${tokenUtils.formatAmount(amount, decimals)} ${symbol}`;
  },

  /**
   * Validate if string is a valid blockchain amount
   */
  isValidAmount: (amount: string): boolean => {
    try {
      BigInt(amount);
      return true;
    } catch {
      return false;
    }
  },

  /**
   * Compare two blockchain amounts
   */
  compareAmounts: (amount1: string, amount2: string): number => {
    try {
      const a = BigInt(amount1);
      const b = BigInt(amount2);
      if (a === b) return 0;
      return a > b ? 1 : -1;
    } catch {
      throw new Error("Invalid amounts for comparison");
    }
  },
};
