"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { User, useAcceptTerms, useLoginWithEmail } from "@privy-io/react-auth";

import { getCsrfHeaders } from "@/app/lib/client/csrf";

export type AuthFlowMode = "login" | "signup";
export type AuthFlowStep = "email" | "code";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Error code Privy returns when the email is not on the beta allowlist.
const ALLOWLIST_REJECTED = "allowlist_rejected";

type UseEmailAuthFlowArgs = {
  mode: AuthFlowMode;
  onAuthenticated: (user: User, isNewUser: boolean) => void;
  onAllowlistRejected: () => void;
};

// Headless email/OTP flow over Privy's whitelabel useLoginWithEmail. Privy owns
// the OTP, CAPTCHA, consent record and wallet creation. This hook handles the
// two-step UI and the existence pre-check that decides login vs signup.
export function useEmailAuthFlow({
  mode,
  onAuthenticated,
  onAllowlistRejected,
}: UseEmailAuthFlowArgs) {
  const [step, setStep] = useState<AuthFlowStep>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [accountMissing, setAccountMissing] = useState(false);
  const [accountExists, setAccountExists] = useState(false);
  const [checkingEmail, setCheckingEmail] = useState(false);

  // The Privy callbacks are registered once, so read the current mode and
  // handlers through refs to avoid stale closures when the modal toggles.
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const onAuthenticatedRef = useRef(onAuthenticated);
  onAuthenticatedRef.current = onAuthenticated;
  const onAllowlistRejectedRef = useRef(onAllowlistRejected);
  onAllowlistRejectedRef.current = onAllowlistRejected;

  const { acceptTerms } = useAcceptTerms();
  const acceptTermsRef = useRef(acceptTerms);
  acceptTermsRef.current = acceptTerms;

  const { sendCode, loginWithCode, state } = useLoginWithEmail({
    onComplete: async ({ user, isNewUser, wasAlreadyAuthenticated }) => {
      // Privy fires onComplete on mount for an existing session; that case is
      // handled elsewhere, so only run for a fresh authentication.
      if (wasAlreadyAuthenticated) return;

      // Record consent on the Privy user for new signups. The checkbox already
      // gated consent, so a failure here must not block the bootstrap.
      if (modeRef.current === "signup" && isNewUser) {
        try {
          await acceptTermsRef.current();
        } catch (termsError) {
          console.warn("[auth] acceptTerms failed:", termsError);
        }
      }

      onAuthenticatedRef.current(user, isNewUser);
    },
    onError: (errorCode) => {
      const codeString = String(errorCode);
      if (codeString === ALLOWLIST_REJECTED) {
        setError(null);
        onAllowlistRejectedRef.current();
        return;
      }
      setError(mapPrivyError(codeString));
    },
  });

  const status = state.status;
  const sendingCode = status === "sending-code" || checkingEmail;
  const verifyingCode = status === "submitting-code";

  // Keep the visible step aligned with Privy's flow state (covers resends).
  useEffect(() => {
    if (status === "awaiting-code-input") {
      setStep("code");
    }
  }, [status]);

  const submitEmail = useCallback(async () => {
    const trimmed = email.trim();
    setError(null);
    setAccountMissing(false);
    setAccountExists(false);

    if (!EMAIL_REGEX.test(trimmed)) {
      setError("Enter a valid email address.");
      return;
    }

    // Check whether the email already has an account before sending a code.
    // Login rejects an unknown email; signup rejects an existing one.
    setCheckingEmail(true);
    try {
      const response = await fetch("/api/auth/login-check", {
        method: "POST",
        headers: {
          ...getCsrfHeaders(),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email: trimmed }),
      });

      if (response.status === 429) {
        setError("Too many attempts. Please wait a moment and try again.");
        return;
      }
      if (!response.ok) {
        setError("Something went wrong. Please try again.");
        return;
      }

      const data: { status?: string } = await response.json();

      if (data.status !== "registered" && data.status !== "available") {
        setError("Something went wrong. Please try again.");
        return;
      }

      if (modeRef.current === "login" && data.status === "available") {
        setAccountMissing(true);
        setError("No account exists for that email.");
        return;
      }

      if (modeRef.current === "signup" && data.status === "registered") {
        setAccountExists(true);
        setError("An account already exists for that email.");
        return;
      }
    } catch {
      setError("Something went wrong. Please try again.");
      return;
    } finally {
      setCheckingEmail(false);
    }

    try {
      // disableSignup stops Privy creating an account from the login entry
      // point even though the pre-check already confirmed one exists.
      await sendCode({
        email: trimmed,
        disableSignup: modeRef.current === "login",
      });
      setStep("code");
    } catch (sendError) {
      // A CAPTCHA failure during the signup challenge can reject sendCode here
      // rather than via onError; surface the actionable message in that case.
      const message = String(
        (sendError as { message?: string })?.message ?? sendError ?? ""
      ).toLowerCase();
      if (message.includes("captcha") || message.includes("600010")) {
        setError(
          "We couldn't verify you're human. Disable any ad/privacy blocker or VPN, then try again."
        );
      } else {
        setError("We couldn't send your code. Please try again.");
      }
    }
  }, [email, sendCode]);

  const submitCode = useCallback(async () => {
    const trimmed = code.trim();
    setError(null);

    if (trimmed.length === 0) {
      setError("Enter the code we sent to your email.");
      return;
    }

    try {
      await loginWithCode({ code: trimmed });
    } catch {
      setError("That code didn't work. Please try again.");
    }
  }, [code, loginWithCode]);

  const resendCode = useCallback(async () => {
    setError(null);
    setCode("");

    try {
      await sendCode({
        email: email.trim(),
        disableSignup: modeRef.current === "login",
      });
    } catch {
      setError("We couldn't resend your code. Please try again.");
    }
  }, [email, sendCode]);

  return {
    step,
    email,
    setEmail,
    code,
    setCode,
    error,
    accountMissing,
    accountExists,
    sendingCode,
    verifyingCode,
    submitEmail,
    submitCode,
    resendCode,
  };
}

// Maps Privy login error codes to copy a user can act on, with a generic
// fallback that does not leak internal detail.
function mapPrivyError(code: string): string {
  // CAPTCHA (Cloudflare Turnstile / hCaptcha) failures surface from Privy with
  // a captcha-prefixed code. Turnstile's "600010" family is a generic
  // challenge-execution failure that is retryable and is most often caused by a
  // privacy/ad-blocking extension, a VPN/proxy, or a flagged network rather
  // than anything the user did wrong. Give them the concrete recovery steps.
  if (code.includes("captcha") || code.includes("600010")) {
    return "We couldn't verify you're human. Disable any ad/privacy blocker or VPN, then try again.";
  }

  switch (code) {
    case "invalid_credentials":
    case "invalid_email_or_phone":
      return "That code didn't work. Please try again.";
    case "expired_or_invalid_code":
    case "max_age_reached":
      return "Your code expired. Please request a new one.";
    case "too_many_requests":
      return "Too many attempts. Please wait a moment and try again.";
    case "disallowed_login_method":
      return "That sign-in method isn't available. Please try again.";
    default:
      return "Something went wrong. Please try again.";
  }
}
