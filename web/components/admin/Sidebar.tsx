"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/app/lib/utils";
import { canAccessPage, type DbRole } from "@/app/lib/admin-roles";

import {
  SettingsIcon,
  UsersIcon,
  ShieldIcon,
  ActivityIcon,
  SendHorizonalIcon,
  ArrowLeftRightIcon,
  BookIcon,
  BitcoinIcon
} from "lucide-react";

const navItems = [
  {
    title: "Dashboard",
    href: "/admin",
    icon: ActivityIcon,
  },
  {
    title: "Hyperlogues",
    href: "/admin/hyperlogues",
    icon: BookIcon,
  },
  {
    title: "Users",
    href: "/admin/users",
    icon: UsersIcon,
  },
  {
    title: "Tokens",
    href: "/admin/tokens",
    icon: BitcoinIcon,
  },
  {
    title: "Moderation",
    href: "/admin/moderation",
    icon: ShieldIcon,
  },
  {
    title: "Submissions",
    href: "/admin/submissions",
    icon: SendHorizonalIcon,
  },
  {
    title: "Transactions",
    href: "/admin/transactions",
    icon: ArrowLeftRightIcon,
  },
  {
    title: "Settings",
    href: "/admin/settings",
    icon: SettingsIcon,
  },
];

export function AdminSidebar({ userRole }: { userRole: DbRole }) {
  const pathname = usePathname();

  const visibleItems = navItems.filter((item) => canAccessPage(userRole, item.href));

  return (
    <div className="w-64 min-h-screen bg-gray-50 border-r">
      <div className="p-6">
        <h2 className="text-lg font-semibold">Admin Panel</h2>
      </div>
      <nav className="px-4 space-y-2">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium",
                pathname === item.href
                  ? "bg-gray-100 text-gray-900"
                  : "text-gray-600 hover:text-gray-900 hover:bg-gray-100"
              )}
            >
              <Icon className="w-5 h-5" />
              {item.title}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
