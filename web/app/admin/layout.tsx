"use client";

import { AdminSidebar } from "@/components/admin/Sidebar";
import LoadingSpinner from "@/components/LoadingSpinner";
import { Toaster } from "@/components/ui/toaster";
import { usePrivy } from "@privy-io/react-auth";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { DbRole } from "@/app/lib/admin-roles";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { authenticated, ready } = usePrivy();
  const router = useRouter();
  const [isValidating, setIsValidating] = useState(true);
  const [hasAdminAccess, setHasAdminAccess] = useState(false);
  const [userRole, setUserRole] = useState<DbRole | null>(null);
  const hasValidated = useRef(false);

  useEffect(() => {
    if (!ready) return;

    if (!authenticated) {
      router.push("/");
      return;
    }

    // Don't re-validate if already succeeded — prevents Privy token
    // refreshes from triggering a re-render cascade on server components
    if (hasValidated.current) return;

    async function validate() {
      try {
        const response = await fetch("/api/admin/validate", {
          method: "GET",
          credentials: "include",
        });

        if (response.ok) {
          const data = await response.json();
          if (data.success && data.hasAdminAccess) {
            hasValidated.current = true;
            setHasAdminAccess(true);
            setUserRole(data.dbRole);
            setIsValidating(false);
          } else {
            router.push("/");
          }
        } else {
          router.push("/");
        }
      } catch (error) {
        console.error("Admin access validation failed:", error);
        router.push("/");
      }
    }

    validate();
  }, [ready, authenticated, router]);

  if (!ready || isValidating) {
    return (
      <div className="flex flex-col min-h-screen items-center justify-center">
        <LoadingSpinner />
        <p className="ml-2">Validating admin access...</p>
      </div>
    );
  }

  if (!authenticated || !hasAdminAccess || !userRole) {
    return (
      <div className="flex flex-col min-h-screen items-center justify-center">
        <LoadingSpinner />
        <p className="ml-2">Redirecting...</p>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen">
      <AdminSidebar userRole={userRole} />
      <main className="flex-1 p-8">{children}</main>
      <Toaster />
    </div>
  );
}
