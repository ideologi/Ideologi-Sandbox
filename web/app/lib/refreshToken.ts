import { usePrivy } from "@privy-io/react-auth";

/**
 * Silent token refresh function that can be called when token validation fails
 * Returns a promise that resolves with the refreshed token, or rejects if refresh fails
 */
export async function refreshPrivyToken(): Promise<string | null> {
  return new Promise((resolve, reject) => {
    let iframe: HTMLIFrameElement | null = null;
    let timeoutId: NodeJS.Timeout | null = null;
    let listenerAttached = false;
    
    // Cleanup function to remove all resources
    const cleanup = () => {
      if (timeoutId) {
        clearTimeout(timeoutId);
        timeoutId = null;
      }
      if (listenerAttached) {
        window.removeEventListener('message', tokenRefreshListener);
        listenerAttached = false;
      }
      if (iframe && iframe.parentNode) {
        document.body.removeChild(iframe);
        iframe = null;
      }
    };
    
    // Listen for message from iframe when refresh is complete
    const tokenRefreshListener = (event: MessageEvent) => {
      // Only process messages from our domain
      if (event.origin !== window.location.origin) return;
      
      // Check if this is our token refresh message
      if (event.data && event.data.type === 'PRIVY_TOKEN_REFRESHED') {
        cleanup();
        
        if (event.data.success) {
          resolve(event.data.token);
        } else {
          reject(new Error('Failed to refresh token'));
        }
      }
    };
    
    try {
      // Create a hidden iframe for silent token refresh
      iframe = document.createElement('iframe');
      iframe.style.display = 'none';
      
      // Set a timeout to handle cases where refresh might hang
      timeoutId = setTimeout(() => {
        cleanup();
        reject(new Error('Token refresh timeout'));
      }, 10000); // 10 seconds timeout
      
      // Attach event listener
      window.addEventListener('message', tokenRefreshListener);
      listenerAttached = true;
      
      // Set src to our token refresh endpoint
      iframe.src = '/api/auth/refresh-token';
      document.body.appendChild(iframe);
      
    } catch (error) {
      cleanup();
      reject(error);
    }
  });
}

/**
 * React hook for refreshing token
 */
export function useTokenRefresh() {
  const { login } = usePrivy();
  
  const refreshToken = async (): Promise<boolean> => {
    try {
      const newToken = await refreshPrivyToken();
      return !!newToken;
    } catch (error) {
      console.error('Failed to refresh token, triggering login:', error);
      login();
      return false;
    }
  };
  
  return { refreshToken };
}
