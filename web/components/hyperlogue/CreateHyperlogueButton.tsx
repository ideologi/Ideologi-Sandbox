"use client";

import Link from "next/link";
import { PlusIcon } from "lucide-react";
import clsx from "clsx";

import { Button } from "@/components/ui/button";
import { useAuthPrompt } from "@/app/ui/auth/AuthModalProvider";

const CREATE_HREF = "/hyperlogues/create";

export default function CreateHyperlogueButton({
  className,
}: {
  className?: string;
}) {
  const { ready, authenticated, openLogin } = useAuthPrompt();

  const handleClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (ready && !authenticated) {
      event.preventDefault();
      openLogin(CREATE_HREF);
    }
  };

  return (
    <Link
      href={CREATE_HREF}
      onClick={handleClick}
      className={clsx("flex-shrink-0", className)}
    >
      <Button size="sm" className="hidden sm:flex items-center gap-1">
        Create Hyperlogue
      </Button>
      <Button
        size="icon"
        className="sm:hidden h-8 w-8 rounded-full"
        aria-label="Create Hyperlogue"
      >
        <PlusIcon className="h-4 w-4" />
      </Button>
    </Link>
  );
}
