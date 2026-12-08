"use client";

import Image from "next/image";
import { X } from "lucide-react";
import { User } from "@privy-io/react-auth";

import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import EmailAuthForm from "./email-auth-form";
import type { AuthFlowMode } from "@/app/hooks/useEmailAuthFlow";

// Heading copy per mode. The layout is identical; the in-modal toggle switches
// between the two.
const COPY: Record<AuthFlowMode, { title: string; subtitle: string }> = {
  login: {
    title: "Welcome Back",
    subtitle: "Log in to continue to Ideologi.",
  },
  signup: {
    title: "Create Your Account",
    subtitle: "Sign up to get started with Ideologi.",
  },
};

type AuthModalProps = {
  open: boolean;
  mode: AuthFlowMode;
  notice?: string | null;
  onOpenChange: (open: boolean) => void;
  onModeChange: (mode: AuthFlowMode) => void;
  onAuthenticated: (user: User, isNewUser: boolean) => void;
  onAllowlistRejected: () => void;
};

// The single auth popup. Presentation only (logo, heading, the shared form with
// its login/signup toggle); the headless Privy SDK inside EmailAuthForm owns
// OTP, CAPTCHA, consent and wallet creation.
export default function AuthModal({
  open,
  mode,
  notice,
  onOpenChange,
  onModeChange,
  onAuthenticated,
  onAllowlistRejected,
}: AuthModalProps) {
  const copy = COPY[mode];
  const otherMode: AuthFlowMode = mode === "login" ? "signup" : "login";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex w-[calc(100%-2rem)] max-h-[calc(100dvh-2rem)] max-w-[480px] flex-col gap-0 overflow-y-auto rounded-[10px] border border-[#D1D5DB] bg-white p-0 shadow-[0px_4px_6px_-2px_rgba(10,13,18,0.03),0px_6px_10px_0px_rgba(10,13,18,0.10)] sm:rounded-[10px] [&>button]:hidden">
        <div className="flex justify-end p-4">
          <DialogClose className="text-[#AFBBEA] outline-none transition-opacity hover:opacity-80 focus:outline-none">
            <X className="h-6 w-6" strokeWidth={2} />
            <span className="sr-only">Close</span>
          </DialogClose>
        </div>

        <div className="flex flex-col items-center gap-10 px-12 pb-12">
          <div className="flex w-80 flex-col items-center gap-6">
            <Image
              src="/assets/logo_without_name.svg"
              alt="Ideologi"
              width={60}
              height={60}
              priority
              className="h-[60px] w-[60px]"
            />
            <DialogHeader className="flex flex-col gap-3 space-y-0 text-center">
              <DialogTitle className="text-center text-2xl font-semibold leading-[1.3] text-[#111827]">
                {copy.title}
              </DialogTitle>
              <DialogDescription className="text-center text-base font-normal leading-6 text-[#4B5563]">
                {copy.subtitle}
              </DialogDescription>
            </DialogHeader>
          </div>

          {notice ? (
            <div
              role="status"
              className="w-80 rounded-[8px] border border-[#A6F4C5] bg-[#ECFDF3] px-4 py-3 text-center text-sm font-medium text-[#067647]"
            >
              {notice}
            </div>
          ) : null}

          {/* Remount on mode change so the step and inputs reset on toggle. */}
          <EmailAuthForm
            key={mode}
            mode={mode}
            onAuthenticated={onAuthenticated}
            onAllowlistRejected={onAllowlistRejected}
            onSwitchMode={() => onModeChange(otherMode)}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
