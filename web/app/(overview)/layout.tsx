import Link from "next/link";

import { Toaster } from "@/components/ui/toaster";
import { InsufficientEthDialog } from "@/components/ui/insufficient-eth-dialog";
import TopNav from "@/components/nav/topnav";
import NavLinks from "@/components/nav/nav-links";
import BottomTabs from "@/components/nav/bottom-tabs";
import ProtectedLayout from "@/components/ProtectedLayout";

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedLayout>
      <div className="flex h-dvh flex-col">
        {/* Top Navigation */}
        <TopNav />
        <div className="flex min-h-0 flex-1">
          {/* Side Navigation — desktop only */}
          <aside className="hidden md:flex w-20 flex-col items-center justify-between pt-32 pb-6">
            <div className="flex flex-col items-center space-y-6">
              <NavLinks />
            </div>
            <Link
              href="/legal"
              className="px-2 text-center text-[0.6rem] leading-tight text-gray-400 transition-colors hover:text-gray-900"
            >
              Terms &amp; Policies
            </Link>
          </aside>
          {/* Main Content Area */}
          <main className="flex-1 overflow-y-auto bg-white border-t md:border-l border-gray-300 md:rounded-tl-lg pb-16 md:pb-0">
            <div className="">{children}</div>
          </main>
        </div>
        {/* Bottom Tab Bar — mobile only */}
        <BottomTabs />
        <Toaster />
        <InsufficientEthDialog />
      </div>
    </ProtectedLayout>
  );
}
