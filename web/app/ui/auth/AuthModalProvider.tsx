"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import type { User } from "@privy-io/react-auth";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import AuthModal from "@/app/ui/auth/auth-modal";
import type { AuthFlowMode } from "@/app/hooks/useEmailAuthFlow";
import { usePostAuthBootstrap } from "@/app/hooks/usePostAuthBootstrap";
import { safeRedirectParam } from "@/app/lib/utils/safe-redirect";

type AuthPromptContextValue = {
  ready: boolean;
  authenticated: boolean;
  isCreatingUser: boolean;
  hasEstablishedAccount: boolean;
  openLogin: (redirectTo?: string) => void;
  openSignup: (redirectTo?: string) => void;
  continueSession: () => void;
};

const AuthPromptContext = createContext<AuthPromptContextValue | null>(null);

export function AuthModalProvider({ children }: { children: React.ReactNode }) {
  const {
    ready,
    authenticated,
    user,
    isCreatingUser,
    hasEstablishedAccount,
    needsTokenRefresh,
    setNeedsTokenRefresh,
    getAccessToken,
    setServerToken,
    tokenSet,
    resetForNewAttempt,
    runBootstrap,
    showAllowlistRejection,
    showAllowlistModal,
    setShowAllowlistModal,
  } = usePostAuthBootstrap();

  const autoOpenedRef = useRef(false);
  const forwardedRef = useRef(false);
  const pendingRedirectRef = useRef<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<AuthFlowMode>("login");
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const openLogin = useCallback((redirectTo?: string) => {
    pendingRedirectRef.current = redirectTo ? safeRedirectParam(redirectTo) : null;
    setAuthNotice(null);
    setAuthMode("login");
    setAuthModalOpen(true);
  }, []);

  const openSignup = useCallback((redirectTo?: string) => {
    pendingRedirectRef.current = redirectTo ? safeRedirectParam(redirectTo) : null;
    setAuthNotice(null);
    setAuthMode("signup");
    setAuthModalOpen(true);
  }, []);

  const handleModeChange = useCallback((mode: AuthFlowMode) => {
    setAuthNotice(null);
    setAuthMode(mode);
  }, []);

  const handleAuthenticated = useCallback(
    (authedUser: User, isNewUser: boolean) => {
      // Carry a pending in-place redirect into the URL so the bootstrap picks it up.
      const target = pendingRedirectRef.current;
      if (target && typeof window !== "undefined") {
        const url = new URL(window.location.href);
        url.searchParams.set("redirect", target);
        window.history.replaceState(null, "", url.toString());
      }
      pendingRedirectRef.current = null;
      setAuthModalOpen(false);
      runBootstrap(authedUser, isNewUser);
    },
    [runBootstrap]
  );

  const continueSession = useCallback(async () => {
    const params = new URLSearchParams(window.location.search);
    const redirectPath = safeRedirectParam(params.get("redirect")) || "/hyperlogues";

    if (!hasEstablishedAccount && user) {
      runBootstrap(user, true);
      return;
    }

    if (needsTokenRefresh) {
      setNeedsTokenRefresh(false);
      openLogin();
      return;
    }

    try {
      const token = await getAccessToken();
      if (!token) {
        openLogin();
        return;
      }
      if (!tokenSet) {
        const success = await setServerToken();
        if (!success) {
          openLogin();
          return;
        }
      }
      window.location.assign(redirectPath);
    } catch {
      resetForNewAttempt();
      openLogin();
    }
  }, [
    hasEstablishedAccount,
    needsTokenRefresh,
    setNeedsTokenRefresh,
    getAccessToken,
    tokenSet,
    setServerToken,
    resetForNewAttempt,
    runBootstrap,
    user,
    openLogin,
  ]);

  // Open the popup only for an ?auth deep link, a ?redirect bounce, or after signup.
  useEffect(() => {
    if (!ready || authenticated || autoOpenedRef.current) return;
    autoOpenedRef.current = true;

    const params = new URLSearchParams(window.location.search);
    const authParam = params.get("auth");
    const hasRedirect = !!safeRedirectParam(params.get("redirect"));
    const signupCreated = params.get("signup") === "created";

    if (signupCreated) {
      setAuthNotice("Account created. Please log in to continue.");
      params.delete("signup");
      const remaining = params.toString();
      window.history.replaceState(
        null,
        "",
        `${window.location.pathname}${remaining ? `?${remaining}` : ""}`
      );
    }

    if (authParam === "signup") {
      setAuthMode("signup");
      setAuthModalOpen(true);
    } else if (authParam === "login" || hasRedirect || signupCreated) {
      setAuthMode("login");
      setAuthModalOpen(true);
    }
  }, [ready, authenticated]);

  // If an authenticated, established user lands on any page still carrying a
  // ?redirect (e.g. after a protected-route bounce), send them to that target
  // instead of leaving them stranded on the welcome screen. Fires once per
  // load and only once the account is confirmed, which keeps it loop-safe.
  useEffect(() => {
    if (!ready || !authenticated || !hasEstablishedAccount) return;
    if (forwardedRef.current) return;

    const target = safeRedirectParam(
      new URLSearchParams(window.location.search).get("redirect")
    );
    if (!target || target === window.location.pathname) return;

    forwardedRef.current = true;
    window.location.assign(target);
  }, [ready, authenticated, hasEstablishedAccount]);

  return (
    <AuthPromptContext.Provider
      value={{
        ready,
        authenticated,
        isCreatingUser,
        hasEstablishedAccount,
        openLogin,
        openSignup,
        continueSession,
      }}
    >
      {children}

      <AuthModal
        open={authModalOpen}
        mode={authMode}
        notice={authNotice}
        onOpenChange={setAuthModalOpen}
        onModeChange={handleModeChange}
        onAuthenticated={handleAuthenticated}
        onAllowlistRejected={showAllowlistRejection}
      />

      {isCreatingUser && (
        <div className="fixed inset-0 z-[9998] flex items-center justify-center bg-white/80 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-3 text-center">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-gray-300 border-t-black" />
            <p className="text-sm text-gray-600">Setting up your account…</p>
          </div>
        </div>
      )}

      <Dialog
        open={showAllowlistModal}
        onOpenChange={(value) => !value && setShowAllowlistModal(false)}
      >
        <DialogContent className="z-[9999]">
          <DialogHeader>
            <DialogTitle>You&apos;re not on the beta list yet</DialogTitle>
            <DialogDescription>
              Ideologi is currently invite-only. Request access below and
              we&apos;ll let you know when access opens up.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3 pt-2">
            <a
              href="https://info.ideologi.org"
              target="_blank"
              rel="noopener noreferrer"
              className="w-full"
            >
              <Button className="w-full bg-black hover:bg-gray-800">
                Request beta access
              </Button>
            </a>
          </div>
        </DialogContent>
      </Dialog>
    </AuthPromptContext.Provider>
  );
}

export function useAuthPrompt(): AuthPromptContextValue {
  const context = useContext(AuthPromptContext);
  if (!context) {
    throw new Error("useAuthPrompt must be used within an AuthModalProvider");
  }
  return context;
}
