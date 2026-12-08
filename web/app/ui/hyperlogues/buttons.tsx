"use client";

import { PlusIcon, PencilIcon } from "@heroicons/react/24/outline";
import Link from "next/link";
import { usePrivy } from "@privy-io/react-auth";

export function CreateHyperlogueButton() {
  return (
    <Link
      href="/hyperlogues/create"
      className="flex h-10 items-center rounded-lg bg-blue-600 px-4 text-sm font-medium text-white transition-colors hover:bg-blue-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
    >
      <span className="hidden md:block">Create Hyperlogue</span>
      <PlusIcon className="h-5 md:ml-4" />
    </Link>
  );
}

export function ReadHyperlogue({ id }: { id: string }) {
  return (
    <Link
      href={`/hyperlogues/${id}/`}
      className="rounded-md border p-2 hover:bg-gray-100"
    >
      View
    </Link>
  );
}

export function EditHyperlogue({ id }: { id: string }) {
  return (
    <Link
      href={`/hyperlogues/${id}/edit`}
      className="rounded-md border p-2 hover:bg-gray-100"
    >
      Edit
    </Link>
  );
}

export function EvaluateHyperlogue({ id }: { id: string }) {
  return (
    <Link
      href={`/hyperlogues/${id}/evaluation`}
      className="rounded-md border p-2 hover:bg-gray-100"
    >
      Evaluate
    </Link>
  );
}

export function JoinHyperlogue({
  id,
  walletAddress,
}: {
  id: string;
  walletAddress?: string;
}) {
  const { user } = usePrivy();
  if (user && user?.wallet?.address == walletAddress) return null;
  return (
    <Link
      href={`/hyperlogues/${id}/join`}
      className="flex h-10 items-center rounded-lg bg-blue-600 px-4 text-sm font-medium text-white transition-colors hover:bg-blue-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
    >
      Join as participant
    </Link>
  );
}

export function EditProfile() {
  return (
    <Link
      href="/profile/edit"
      className="flex h-10 items-center rounded-lg bg-blue-600 px-4 text-sm font-medium text-white transition-colors hover:bg-blue-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
    >
      <span className="hidden md:block">Edit profile</span>
      <PencilIcon className="h-5 md:ml-4" />
    </Link>
  );
}

export function TestButton({
  text,
  id,
  walletAddress,
}: {
  text: string;
  id?: string;
  walletAddress?: string;
}) {
  const { user } = usePrivy();
  if (user && user?.wallet?.address == walletAddress) return null;
  return (
    <Link
      href={`/hyperlogues/${id}/`}
      className="rounded-md border p-2 hover:bg-gray-100"
    >
      {text}
    </Link>
  );
}
