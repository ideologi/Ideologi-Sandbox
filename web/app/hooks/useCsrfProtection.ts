"use client";

import { useCallback } from "react";
import { getCsrfHeaders, getCsrfToken, fetchWithCsrf } from "@/app/lib/client/csrf";

/**
 * React hook for CSRF protection in components
 * Provides utilities to make CSRF-protected API requests
 * 
 * @example
 * ```typescript
 * function MyComponent() {
 *   const { csrfFetch, csrfHeaders } = useCsrfProtection();
 *   
 *   const handleSubmit = async () => {
 *     const response = await csrfFetch('/api/some-endpoint', {
 *       method: 'POST',
 *       body: JSON.stringify(data),
 *     });
 *   };
 *   
 *   return <button onClick={handleSubmit}>Submit</button>;
 * }
 * ```
 */
export function useCsrfProtection() {
  const csrfFetch = useCallback(
    async (url: string, options: RequestInit = {}): Promise<Response> => {
      return fetchWithCsrf(url, options);
    },
    []
  );

  const csrfHeaders = useCallback(() => {
    return getCsrfHeaders();
  }, []);

  const token = useCallback(() => {
    return getCsrfToken();
  }, []);

  return {
    /**
     * Fetch wrapper with CSRF token automatically included
     */
    csrfFetch,
    
    /**
     * Get CSRF headers object to merge with your custom headers
     */
    csrfHeaders,
    
    /**
     * Get the raw CSRF token value
     */
    token,
  };
}
