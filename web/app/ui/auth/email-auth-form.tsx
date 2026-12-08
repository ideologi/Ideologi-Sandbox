"use client";

import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { Captcha, User } from "@privy-io/react-auth";

import { cn } from "@/app/lib/utils";
import {
  useEmailAuthFlow,
  type AuthFlowMode,
} from "@/app/hooks/useEmailAuthFlow";

// Privy holds the consent record via useAcceptTerms; this link points to the
// legal hub where users can read every document they are agreeing to.
const LEGAL_HREF = "/legal";

const MODES: AuthFlowMode[] = ["login", "signup"];

type EmailAuthFormProps = {
  mode: AuthFlowMode;
  onAuthenticated: (user: User, isNewUser: boolean) => void;
  onAllowlistRejected: () => void;
  onSwitchMode: () => void;
};

// Shared email/OTP form for both modes, including the segmented login/signup
// toggle. The mounted Captcha is what enables Privy's invisible CAPTCHA on the
// headless sendCode call.
export default function EmailAuthForm({
  mode,
  onAuthenticated,
  onAllowlistRejected,
  onSwitchMode,
}: EmailAuthFormProps) {
  const {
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
  } = useEmailAuthFlow({ mode, onAuthenticated, onAllowlistRejected });

  const [termsAccepted, setTermsAccepted] = useState(false);

  // Either pre-check failure offers a one-tap switch to the other mode.
  const switchLabel: string | null = accountMissing
    ? "Sign up instead"
    : accountExists
      ? "Log in instead"
      : null;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (step === "email") {
      submitEmail();
    } else {
      submitCode();
    }
  };

  const emailStepDisabled =
    sendingCode || (mode === "signup" && !termsAccepted);

  const verifyLabel = verifyingCode
    ? "Verifying…"
    : mode === "login"
      ? "Log in"
      : "Create account";

  return (
    <form onSubmit={handleSubmit} className="flex w-full flex-col gap-10">
      {/* Privy invisible CAPTCHA. Renders nothing for an invisible challenge
          and is required to protect the headless sendCode call. */}
      <Captcha />

      <div className="flex flex-col gap-8">
        {step === "email" ? (
          <>
            <div className="flex flex-col gap-4">
              <div className="flex h-12 w-full rounded-[10px] bg-[#AFBBEA] p-1">
                {MODES.map((segment) => {
                  const active = segment === mode;
                  return (
                    <button
                      key={segment}
                      type="button"
                      onClick={() => {
                        if (!active) onSwitchMode();
                      }}
                      className={cn(
                        "flex flex-1 items-center justify-center rounded-md text-base text-[#111827] transition-colors",
                        active ? "bg-white" : "bg-transparent"
                      )}
                    >
                      {segment === "login" ? "Login" : "Signup"}
                    </button>
                  );
                })}
              </div>
              <p className="text-center text-base text-[#4B5563]">
                Enter your email and we&apos;ll send you a one-time code.
              </p>
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="auth-email"
                className="flex items-center gap-1 text-base text-[#4B5563]"
              >
                Email
                <span className="text-sm font-medium text-[#111827]">*</span>
              </label>
              <input
                id="auth-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoFocus
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="your@example.com"
                className="h-12 w-full rounded-md border-[1.5px] border-[#D1D5DB] px-3 text-base text-[#111827] outline-none placeholder:text-[#D1D5DB] focus:border-[#111827]"
                disabled={sendingCode}
              />
            </div>

            {mode === "signup" && (
              <label className="flex cursor-pointer items-center gap-3">
                <input
                  type="checkbox"
                  checked={termsAccepted}
                  onChange={(event) => setTermsAccepted(event.target.checked)}
                  className="h-6 w-6 shrink-0 accent-[#111827]"
                />
                <span className="text-sm text-[#111827]">
                  I agree to Ideologi&apos;s{" "}
                  <a
                    href={LEGAL_HREF}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline underline-offset-2"
                  >
                    Terms &amp; Policies
                  </a>
                  .
                </span>
              </label>
            )}

            {error && (
              <p className="text-sm text-red-600" role="alert">
                {error}
                {switchLabel && (
                  <>
                    {" "}
                    <button
                      type="button"
                      onClick={onSwitchMode}
                      className="font-medium text-[#111827] underline underline-offset-2"
                    >
                      {switchLabel}
                    </button>
                  </>
                )}
              </p>
            )}
          </>
        ) : (
          <>
            <p className="text-center text-base text-[#4B5563]">
              Enter the code we sent to{" "}
              <span className="font-medium text-[#111827]">{email}</span>.
            </p>

            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              value={code}
              onChange={(event) => setCode(event.target.value)}
              placeholder="Enter code"
              className="h-12 w-full rounded-md border-[1.5px] border-[#D1D5DB] px-3 text-center text-base tracking-widest text-[#111827] outline-none placeholder:text-[#D1D5DB] focus:border-[#111827]"
              disabled={verifyingCode}
            />

            <button
              type="button"
              onClick={resendCode}
              disabled={verifyingCode}
              className="text-center text-xs text-[#4B5563] underline underline-offset-2 disabled:opacity-50"
            >
              Resend code
            </button>

            {error && (
              <p className="text-sm text-red-600" role="alert">
                {error}
              </p>
            )}
          </>
        )}
      </div>

      <div className="flex flex-col items-center gap-4">
        <button
          type="submit"
          disabled={step === "email" ? emailStepDisabled : verifyingCode}
          className="inline-flex h-12 items-center justify-center gap-2 rounded-md bg-[#111827] px-4 text-base font-semibold text-[#AFBBEA] transition-colors hover:bg-[#1f2937] disabled:opacity-50"
        >
          {step === "email" ? (
            <>
              {sendingCode ? "Sending…" : "Continue"}
              {!sendingCode && (
                <ChevronRight className="h-5 w-5" strokeWidth={2} />
              )}
            </>
          ) : (
            verifyLabel
          )}
        </button>

        <p className="text-center text-xs text-[#D1D5DB]">Powered by Privy</p>
      </div>
    </form>
  );
}
