import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Legal",
};

const DOCUMENTS = [
  { href: "/legal/terms", label: "Terms of Use" },
  { href: "/legal/privacy", label: "Privacy Policy" },
  { href: "/legal/code-of-conduct", label: "Code of Conduct" },
  { href: "/legal/content-policy", label: "Content Policy" },
];

export default function LegalIndexPage() {
  return (
    <div>
      <h1 className="text-3xl font-semibold text-[#111827]">Legal</h1>
      <p className="mt-4 leading-7 text-[#4B5563]">
        The documents below govern your access to and use of the Ideologi
        Services. Select one to read it in full.
      </p>
      <ul className="mt-8 space-y-3">
        {DOCUMENTS.map((doc) => (
          <li key={doc.href}>
            <Link
              href={doc.href}
              className="font-medium text-[#111827] underline underline-offset-2 transition-colors hover:text-[#4B5563]"
            >
              {doc.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
