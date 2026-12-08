import Link from "next/link";
import Image from "next/image";

const LEGAL_NAV = [
  { href: "/legal/terms", label: "Terms of Use" },
  { href: "/legal/privacy", label: "Privacy Policy" },
  { href: "/legal/code-of-conduct", label: "Code of Conduct" },
  { href: "/legal/content-policy", label: "Content Policy" },
];

export default function LegalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <header className="border-b border-gray-200">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center">
            <Image
              src="/assets/logo.svg"
              alt="Ideologi"
              width={143}
              height={40}
              priority
              className="h-7 w-auto"
            />
          </Link>
          <Link
            href="/"
            className="text-sm text-[#4B5563] transition-colors hover:text-[#111827]"
          >
            Back to app
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-10">
        {children}
      </main>

      <footer className="border-t border-gray-200">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-3 px-6 py-6 text-sm text-[#4B5563] sm:flex-row sm:items-center sm:justify-between">
          <nav className="flex flex-wrap gap-x-4 gap-y-2">
            {LEGAL_NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="transition-colors hover:text-[#111827]"
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <a
            href="mailto:contact@ideologi.org"
            className="transition-colors hover:text-[#111827]"
          >
            contact@ideologi.org
          </a>
        </div>
      </footer>
    </div>
  );
}
