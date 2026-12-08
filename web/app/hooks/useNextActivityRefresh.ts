"use client";

import { createContext, useContext } from "react";

interface NextActivityContextType {
  refreshNextActivity: () => void;
}

export const NextActivityContext = createContext<NextActivityContextType | null>(null);

export const useNextActivityRefresh = () => {
  const context = useContext(NextActivityContext);
  if (!context) {
    // Return a no-op function if context is not available
    return { refreshNextActivity: () => {} };
  }
  return context;
};