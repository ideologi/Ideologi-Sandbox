"use client";

import Link from "next/link";

import { TableRow } from "../ui/table";
import { useAuthPrompt } from "@/app/ui/auth/AuthModalProvider";

export default function HyperlogueRowLink({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: React.ReactNode;
}) {
  const { ready, authenticated, openLogin } = useAuthPrompt();

  return (
    <Link href={href} legacyBehavior>
      <TableRow
        className={className}
        onClickCapture={(event) => {
          // When logged out, open the login popup instead of following any link
          // inside the row.
          if (ready && !authenticated) {
            event.preventDefault();
            event.stopPropagation();
            openLogin(href);
          }
        }}
      >
        {children}
      </TableRow>
    </Link>
  );
}
