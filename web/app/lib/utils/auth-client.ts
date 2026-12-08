/**
 * Clears all authentication-related data from the client
 * This includes cookies, localStorage, and sessionStorage
 */
export function clearClientAuthData(): void {
  // Clear all auth-related cookies
  const clearCookie = (name: string) => {
    document.cookie = `${name}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax`;
    document.cookie = `${name}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; domain=${window.location.hostname}; SameSite=Lax`;
  };
  
  // Clear Privy token and refresh cookies
  clearCookie('privy-token');
  clearCookie('token-needs-refresh');
  clearCookie('privy-refresh-token');
  clearCookie('privy-session');
  
  // Clear any auth-related items from localStorage and sessionStorage
  try {
    const localStorageKeys = Object.keys(localStorage);
    localStorageKeys.forEach(key => {
      if (key.includes('privy') || key.includes('auth') || key.includes('token')) {
        localStorage.removeItem(key);
      }
    });
    
    const sessionStorageKeys = Object.keys(sessionStorage);
    sessionStorageKeys.forEach(key => {
      if (key.includes('privy') || key.includes('auth') || key.includes('token')) {
        sessionStorage.removeItem(key);
      }
    });
  } catch (storageError) {
    console.debug("Error clearing storage:", storageError);
  }
}
