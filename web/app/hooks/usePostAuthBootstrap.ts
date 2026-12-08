"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { User } from "@privy-io/react-auth";
import { usePrivy, useCreateWallet } from "@privy-io/react-auth";
import { useSmartWallets } from "@privy-io/react-auth/smart-wallets";
import { useQueryClient } from "@tanstack/react-query";

import { toast } from "./use-toast";
import { getCsrfHeaders } from "@/app/lib/client/csrf";
import { postServerToken } from "@/app/lib/client/set-server-token";
import { USER_QUERY_KEYS } from "@/app/hooks/useUserProfile";
import { safeRedirectParam } from "@/app/lib/utils/safe-redirect";

type CreationStatus = "IDLE" | "WAITING_FOR_WALLET" | "CREATING" | "DONE";

const MAX_USER_CREATION_RETRIES = 5;
const MAX_WALLET_PROVISION_RETRIES = 3;

// Per-tab guard keyed by Privy user id so createWallet() is kicked off at most
// once per user even when the hook is mounted by more than one component.
// Keying by id resets it when a different user signs in; a logout reload clears
// it entirely.
let walletEnsuredFor: string | null = null;

/**
 * Drives the single onboarding transaction that must complete after Privy
 * authentication succeeds: sets the server token cookie, provisions the
 * embedded/smart wallet, and creates the application user record (each step
 * retried in-flow up to its own bound). All three steps are treated as one
 * logical transaction — the account is only "established" once the user row and
 * a linked wallet both exist, and a new signup is forced back through the normal
 * login flow afterwards. There is deliberately no refresh-triggered self-heal:
 * a half-completed account cannot log in until the transaction finishes.
 * Also handles the beta allowlist rejection. Entry-agnostic: the same flow runs
 * whether the user authenticated through the Privy modal or the headless email
 * screens.
 */
export function usePostAuthBootstrap() {
  const { ready, authenticated, getAccessToken, user, logout } = usePrivy();
  const { client } = useSmartWallets();
  const { createWallet } = useCreateWallet();
  const queryClient = useQueryClient();
  const router = useRouter();

  const [loginUser, setLoginUser] = useState<User | null>(null);
  const [isNewUser, setIsNewUser] = useState(false);
  const [isCreatingUser, setIsCreatingUser] = useState(false);
  const [apiCallAttempted, setApiCallAttempted] = useState(false);
  const [hasEstablishedAccount, setHasEstablishedAccount] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [needsTokenRefresh, setNeedsTokenRefresh] = useState(false);
  const [tokenSet, setTokenSet] = useState(false);
  const [walletTimeout, setWalletTimeout] = useState<NodeJS.Timeout | null>(null);
  const [walletProvisionRetries, setWalletProvisionRetries] = useState(0);
  const [creationStatus, setCreationStatus] = useState<CreationStatus>("IDLE");
  const [showAllowlistModal, setShowAllowlistModal] = useState(false);

  const sessionIdRef = useRef(0);
  const loginUserRef = useRef(loginUser);

  // createOnLogin only fires for the Privy modal, not headless useLoginWithEmail,
  // so new accounts authenticate with no embedded wallet and the smart wallet
  // never provisions. Create the embedded wallet ourselves when one is missing.
  // createWallet throws if one already exists, so existing accounts are
  // untouched. Guarded per id so concurrent mounts issue at most one call.
  const ensureEmbeddedWallet = useCallback(async (privyId: string) => {
    if (walletEnsuredFor === privyId) {
      return;
    }
    walletEnsuredFor = privyId;

    const hasEmbeddedWallet = !!user?.linkedAccounts?.some(
      (account) =>
        account.type === "wallet" &&
        (account.walletClientType === "privy" ||
          account.walletClientType === "privy-v2")
    );

    if (hasEmbeddedWallet) {
      return;
    }

    try {
      await createWallet();
    } catch (error) {
      // Expected when the user already has an embedded wallet (race with
      // Privy's own provisioning). Log so a genuine provisioning failure is
      // still visible, but never block the bootstrap on it.
      console.warn("[bootstrap] ensureEmbeddedWallet:", error);
    }
  }, [user?.linkedAccounts, createWallet]);

  // Function to set server token after Privy authentication
  const setServerToken = useCallback(async () => {
    try {
      const token = await getAccessToken();
      if (!token) {
        throw new Error("No access token available");
      }

      // Routed through the shared, deduplicated helper so concurrent callers
      // (this hook can be mounted by more than one component, plus runBootstrap
      // and the fetch interceptor) collapse into a single set-token request
      // instead of bursting through the authBootstrap rate limit.
      const ok = await postServerToken(token);
      if (!ok) {
        throw new Error("Failed to set server token");
      }

      setTokenSet(true);
      return true;
    } catch (error) {
      console.error("[bootstrap] Failed to set server token:", error);
      return false;
    }
  }, [getAccessToken]);

  // Ref to track timeouts for cleanup
  const accountCheckTimeouts = useRef<NodeJS.Timeout[]>([]);

  // Function to check if user has an established account
  const checkEstablishedAccount = useCallback(async (privyId: string, retries = 3) => {
    try {
      const response = await fetch("/api/user");
      if (response.ok) {
        const userData = await response.json();
        // Strict onboarding gate: account is established only when the user row
        // exists and a wallet is linked.
        setHasEstablishedAccount(!!userData.privyId && !!userData.walletAddress);
        // Prime the React Query user profile cache with this result.
        // ProfileNav fires useUserProfile() before the privy-token cookie is set,
        // which can cache user=null. Overwriting here ensures ProtectedLayout sees
        // a valid user when the user navigates to a protected route.
        queryClient.setQueryData(USER_QUERY_KEYS.profile, userData);
      } else if (response.status === 404) {
        // User not found in database - this is expected for new users
        setHasEstablishedAccount(false);
      } else if (response.status === 401 || response.status === 403) {
        // Auth error - retry after a short delay
        if (retries > 0) {
          const timeoutId = setTimeout(() => {
            checkEstablishedAccount(privyId, retries - 1);
          }, 1000);
          accountCheckTimeouts.current.push(timeoutId);
        } else {
          setHasEstablishedAccount(false);
        }
      } else {
        setHasEstablishedAccount(false);
      }
    } catch (error) {
      if (retries > 0) {
        const timeoutId = setTimeout(() => {
          checkEstablishedAccount(privyId, retries - 1);
        }, 1000);
        accountCheckTimeouts.current.push(timeoutId);
      } else {
        setHasEstablishedAccount(false);
      }
    }
  }, [queryClient]);

  // Keep ref updated with latest loginUser to prevent stale closures
  loginUserRef.current = loginUser;

  // Ref to track user creation retry timeouts
  const userCreationTimeouts = useRef<NodeJS.Timeout[]>([]);

  const handleUserCreation = useCallback(async (
    userId: string,
    userEmail: string | undefined,
    walletAddress: string | undefined,
    currentSessionId: number,
    currentRetry: number = 0,
    forceReloginAfterSuccess: boolean = false
  ) => {
    // Prevent stale callbacks from executing
    if (sessionIdRef.current !== currentSessionId) {
      return;
    }

    try {
      setApiCallAttempted(true);

      // Create user even if wallet address is undefined, we can update it later
      const response = await fetch("/api/user", {
        method: "POST",
        headers: {
          ...getCsrfHeaders(),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          privyId: userId,
          email: userEmail || null,
          walletAddress: walletAddress || null,
        }),
      });

      if (response.ok) {
        // Double-check session is still valid
        if (sessionIdRef.current !== currentSessionId) {
          return;
        }

        setCreationStatus("DONE");
        // Get the redirect URL from query parameters or use default
        const params = new URLSearchParams(window.location.search);
        const redirectPath =
          safeRedirectParam(params.get("redirect")) || "/hyperlogues";

        if (forceReloginAfterSuccess) {
          // Tear down all bootstrap UI state before leaving so the
          // "Setting up your account" overlay cannot persist across the
          // logout/redirect boundary.
          setIsCreatingUser(false);
          setApiCallAttempted(false);
          setRetryCount(0);

          // Reset the wallet guard so the subsequent fresh login is not blocked
          // by this signup's claim on the user id.
          walletEnsuredFor = null;

          await logout().catch((error) => {
            console.error("[bootstrap] Failed to log out after onboarding:", error);
          });

          // Hard navigation guarantees every piece of in-memory bootstrap state
          // (overlay, refs, Privy session cache) is cleared before the user
          // re-enters through the normal login flow. The signup=created flag is
          // only ever set here, on a confirmed successful account creation, so
          // the login screen can safely show the "account created" notice.
          window.location.assign(
            `/?auth=login&signup=created&redirect=${encodeURIComponent(
              redirectPath
            )}`
          );
          return;
        }

        router.push(redirectPath);
      } else if (response.status === 403) {
        // Terms not accepted (server-side gate). This will not resolve on retry,
        // so stop here, surface a clear message, and reset to let the user retry
        // the flow (accepting the terms this time).
        toast({
          title: "Terms required",
          description:
            "You must accept the Terms of Service to create an account.",
          variant: "destructive",
        });
        setCreationStatus("IDLE");
        setIsCreatingUser(false);
        setApiCallAttempted(false);
        setRetryCount(0);
        return;
      } else {
        throw new Error(`Failed to create/update user: ${response.status}`);
      }
    } catch (error) {
      console.error("[bootstrap] User creation/update failed:", error);

      // Check if session is still valid before retrying
      if (sessionIdRef.current !== currentSessionId) {
        return;
      }

      // Retry logic if we haven't exceeded maximum retries
      if (currentRetry < MAX_USER_CREATION_RETRIES) {
        const nextRetry = currentRetry + 1;
        setRetryCount(nextRetry);
        toast({
          title: "Retrying user creation",
          description: `Attempt ${nextRetry} of ${MAX_USER_CREATION_RETRIES}`,
        });

        // Wait a bit longer between retries
        const timeoutId = setTimeout(() => {
          // Only retry if session is still valid and loginUser exists
          if (sessionIdRef.current === currentSessionId && loginUserRef.current) {
            handleUserCreation(
              userId,
              userEmail,
              walletAddress,
              currentSessionId,
              nextRetry,
              forceReloginAfterSuccess
            );
          }
        }, 2000 * nextRetry); // Exponential backoff
        userCreationTimeouts.current.push(timeoutId);
      } else {
        toast({
          title: "Account not created",
          description:
            "Something went wrong while creating your account. Please try again or contact support.",
          variant: "destructive",
        });
        // Reset states to allow user to try again
        setCreationStatus("IDLE");
        setIsCreatingUser(false);
        setApiCallAttempted(false);
        setRetryCount(0);
      }
    }
  }, [logout, router]);

  // PHASE 1: Initialization - Transition from IDLE to WAITING_FOR_WALLET
  useEffect(() => {
    const userId = loginUser?.id;
    if (isNewUser && userId && creationStatus === "IDLE" && !apiCallAttempted) {
      setCreationStatus("WAITING_FOR_WALLET");
      setWalletProvisionRetries(0);
      setIsCreatingUser(true); // To show UI state

      // Provision the embedded signer if the headless login left the account
      // without one; the smart wallet (waited on below) cannot exist without it.
      ensureEmbeddedWallet(userId);

      toast({
        title: "Creating Smart Wallet",
        description: "Please wait while we create your smart wallet...",
      });
    }
  }, [isNewUser, loginUser?.id, creationStatus, apiCallAttempted, ensureEmbeddedWallet]);

  // PHASE 2: Waiting for Wallet - Transition from WAITING_FOR_WALLET to CREATING
  useEffect(() => {
    if (creationStatus !== "WAITING_FOR_WALLET") return;

    const userId = loginUser?.id;
    const userEmail = loginUser?.email?.address;
    const currentSessionId = sessionIdRef.current;

    // Check if wallet is ready
    if (client?.account?.address) {
      const walletAddress = client.account.address;

      // Wallet found!
      if (walletTimeout) {
        clearTimeout(walletTimeout);
        setWalletTimeout(null);
      }

      toast({
        title: "Creating Account",
        description: "Setting up your account with wallet...",
      });

      setCreationStatus("CREATING");
      handleUserCreation(
        userId!,
        userEmail,
        walletAddress,
        currentSessionId,
        0,
        true
      );
      return;
    }

    // If timeout hasn't been set yet, set it now
    if (!walletTimeout) {
      const timeout = setTimeout(() => {
        if (walletProvisionRetries < MAX_WALLET_PROVISION_RETRIES) {
          const nextRetry = walletProvisionRetries + 1;
          setWalletProvisionRetries(nextRetry);
          toast({
            title: "Retrying wallet setup",
            description: `Attempt ${nextRetry} of ${MAX_WALLET_PROVISION_RETRIES}`,
          });
          if (userId) {
            void ensureEmbeddedWallet(userId);
          }
          setWalletTimeout(null);
          return;
        }

        toast({
          title: "Account not created",
          description:
            "We couldn't set up your wallet. Please try again to create your account.",
          variant: "destructive",
        });
        setCreationStatus("IDLE");
        setIsCreatingUser(false);
        setApiCallAttempted(false);
        setRetryCount(0);
      }, 30000); // 30 second timeout

      setWalletTimeout(timeout);
    }
  }, [
    creationStatus,
    client?.account?.address,
    ensureEmbeddedWallet,
    handleUserCreation,
    loginUser?.email?.address,
    loginUser?.id,
    walletProvisionRetries,
    walletTimeout,
  ]);

  // Automatically refresh server token when user is already authenticated on page load
  // This handles the case where user returns to the page with a valid Privy session
  // but the server cookie may be stale or expired
  useEffect(() => {
    const refreshTokenOnLoad = async () => {
      // Only run if authenticated, has user, and token hasn't been set yet
      if (authenticated && user?.id && !tokenSet && ready) {
        const success = await setServerToken();
        if (!success) {
          // If token refresh fails, user may need to re-authenticate
          console.warn("Failed to refresh server token on page load");
        }
      }
    };

    refreshTokenOnLoad();
  }, [authenticated, user?.id, tokenSet, ready, setServerToken]);

  // Check if user has an established account when authenticated and token is set
  // Use primitive dependencies to prevent unnecessary re-runs
  useEffect(() => {
    const userId = user?.id;

    if (authenticated && userId && tokenSet) {
      checkEstablishedAccount(userId);
    } else {
      setHasEstablishedAccount(false);
    }
  }, [authenticated, user?.id, tokenSet, checkEstablishedAccount]);

  // Cleanup all timeouts on unmount
  useEffect(() => {
    return () => {
      if (walletTimeout) {
        clearTimeout(walletTimeout);
      }
      // Clear all account check timeouts
      accountCheckTimeouts.current.forEach(timeoutId => clearTimeout(timeoutId));
      accountCheckTimeouts.current = [];
      // Clear all user creation timeouts
      userCreationTimeouts.current.forEach(timeoutId => clearTimeout(timeoutId));
      userCreationTimeouts.current = [];
    };
  }, [walletTimeout]);

  // Check for token refresh needs on mount and periodically
  useEffect(() => {
    const checkTokenRefreshNeeded = () => {
      const refreshNeeded = document.cookie.includes("token-needs-refresh=true");
      setNeedsTokenRefresh(refreshNeeded);
      if (refreshNeeded) {
        // Clear the cookie
        document.cookie = "token-needs-refresh=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT;";
      }
    };

    checkTokenRefreshNeeded();

    // Also check when focus returns to the window
    const handleFocus = () => checkTokenRefreshNeeded();
    window.addEventListener("focus", handleFocus);

    return () => window.removeEventListener("focus", handleFocus);
  }, []);

  // Resets every piece of bootstrap state so a fresh authentication attempt
  // starts clean. Used by the entry UIs before kicking off a new login.
  const resetForNewAttempt = useCallback(() => {
    setIsCreatingUser(false);
    setApiCallAttempted(false);
    setRetryCount(0);
    setTokenSet(false);
    setWalletProvisionRetries(0);

    if (walletTimeout) {
      clearTimeout(walletTimeout);
      setWalletTimeout(null);
    }
  }, [walletTimeout]);

  // Runs the full post-authentication bootstrap. Mirrors the previous
  // useLogin().onComplete body and is shared by the modal and the headless
  // email screens.
  const runBootstrap = useCallback(async (
    authenticatedUser: User,
    newUser: boolean
  ) => {
    // Increment session ID to invalidate any pending operations
    sessionIdRef.current += 1;

    // Reset states for new login attempt
    setApiCallAttempted(false);
    setRetryCount(0);
    setTokenSet(false);
    setWalletProvisionRetries(0);

    // Clear any existing wallet timeout
    if (walletTimeout) {
      clearTimeout(walletTimeout);
      setWalletTimeout(null);
    }

    setIsNewUser(newUser);

    // First, set the server token before any other operations
    const tokenSetSuccessfully = await setServerToken();

    if (!tokenSetSuccessfully) {
      toast({
        title: "Login Error",
        description: "Failed to establish connection. Please try again.",
        variant: "destructive",
      });
      return;
    }

    if (newUser) {
      setIsCreatingUser(true);
      toast({
        title: "Creating Smart Account",
        description: "Please wait while we create your smart account.",
      });
      // Store the user data, the effect will handle the rest
      setLoginUser(authenticatedUser);
    } else {
      // For existing Privy users, we still need to check if they exist in our database
      setLoginUser(authenticatedUser);

      // Check if user exists in our database
      try {
        const response = await fetch("/api/user");
        if (response.ok) {
          const userData = await response.json();
          if (userData.privyId && userData.walletAddress) {
            const params = new URLSearchParams(window.location.search);
            const redirectPath =
              safeRedirectParam(params.get("redirect")) || "/hyperlogues";
            // Hard navigation so the protected destination renders with the
            // server session already applied. A client-side push can outrun the
            // auth state and get bounced back to "/".
            window.location.assign(redirectPath);
            return;
          }
        }

        // User doesn't exist in our database, treat as new user
        setIsNewUser(true);
        setIsCreatingUser(true);
        setWalletProvisionRetries(0);
        toast({
          title: "Setting up your account",
          description: "Please wait while we set up your account.",
        });
      } catch (error) {
        // On error, treat as new user to be safe
        setIsNewUser(true);
        setIsCreatingUser(true);
        setWalletProvisionRetries(0);
        toast({
          title: "Setting up your account",
          description: "Please wait while we set up your account.",
        });
      }
    }
  }, [walletTimeout, setServerToken, router]);

  // Surfaces the beta allowlist modal. The headless email flow receives an
  // allowlist rejection as a single error from Privy, so the screens call this
  // directly to prompt the user to request beta access.
  const showAllowlistRejection = useCallback(() => {
    setShowAllowlistModal(true);
  }, []);

  return {
    ready,
    authenticated,
    user,
    getAccessToken,
    setServerToken,
    tokenSet,
    runBootstrap,
    resetForNewAttempt,
    showAllowlistRejection,
    isCreatingUser,
    creationStatus,
    hasEstablishedAccount,
    needsTokenRefresh,
    setNeedsTokenRefresh,
    showAllowlistModal,
    setShowAllowlistModal,
  };
}
