"use client";

import { Button } from "@/components/ui/button";

type HomeAuthButtonsProps = {
  ready: boolean;
  authenticated: boolean;
  isCreatingUser: boolean;
  hasEstablishedAccount: boolean;
  onLogin: () => void;
  onSignup: () => void;
  onContinue: () => void;
};

/**
 * Presentational auth buttons for the public home header. All auth state and
 * the Privy login modal are owned by HomePage (the single bootstrap owner); this
 * component only renders the correct call-to-action and forwards clicks.
 */
export default function HomeAuthButtons({
  ready,
  authenticated,
  isCreatingUser,
  hasEstablishedAccount,
  onLogin,
  onSignup,
  onContinue,
}: HomeAuthButtonsProps) {
  if (!ready) return null;

  if (authenticated) {
    return (
      <Button
        variant="default"
        className="text-sm bg-black hover:bg-gray-800 px-16 py-2"
        disabled={isCreatingUser}
        onClick={onContinue}
      >
        {hasEstablishedAccount ? "Resume" : "Continue"}
      </Button>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <Button
        variant="default"
        className="text-sm bg-white text-black border border-black hover:bg-gray-100 px-6 py-2"
        onClick={onLogin}
      >
        Log in
      </Button>
      <Button
        variant="default"
        className="text-sm bg-black hover:bg-gray-800 px-6 py-2"
        onClick={onSignup}
      >
        Sign up
      </Button>
    </div>
  );
}
