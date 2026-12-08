"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import Image from "next/image";
import { useAuthPrompt } from "@/app/ui/auth/AuthModalProvider";
import { isPublicRoute } from "@/app/lib/auth/route-access";

const links = [
  {
    name: "Activity",
    href: "/activity",
    icon: "/assets/activity.svg",
    lightIcon: "/assets/light_activity.svg",
    subpath: [
      "/activity",
      "/activity/share",
      "/activity/score",
      "/activity/preview",
    ],
  },
  {
    name: "Hyperlogues",
    href: "/hyperlogues",
    icon: "/assets/hyperlogues.svg",
    lightIcon: "/assets/light_hyperlogues.svg",
    subpath: [
      "/hyperlogues/in-progress",
      "/hyperlogues/posted",
      "/hyperlogues/create",
      "/hyperlogues/preview",
    ],
  },
  {
    name: "Community",
    href: "/community",
    icon: "/assets/members.svg",
    lightIcon: "/assets/light_members.svg",
    subpath: ["/community/following"],
  },
  {
    name: "Assistance",
    href: "/assistance",
    icon: "/assets/support.svg",
    lightIcon: "/assets/light_support.svg",
    subpath: null,
  },
];

export default function BottomTabs() {
  const pathname = usePathname();
  const { authenticated, openLogin } = useAuthPrompt();

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-50 flex md:hidden bg-white border-t border-gray-200"
      style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
    >
      {links.map((link) => {
        const isActive =
          pathname === link.href || link.subpath?.includes(pathname);
        return (
          <Link
            key={link.name}
            href={link.href}
            onClick={(event) => {
              // When logged out, open the login popup for protected tabs.
              if (!authenticated && !isPublicRoute(link.href)) {
                event.preventDefault();
                openLogin(link.href);
              }
            }}
            className={clsx(
              "flex flex-1 flex-col items-center justify-center py-2 gap-0.5 transition-colors",
              isActive ? "text-gray-900" : "text-gray-400"
            )}
          >
            <Image
              src={isActive ? link.icon : link.lightIcon}
              alt={link.name}
              width={28}
              height={28}
              priority={true}
              className="w-6 h-6"
            />
            <span
              className={clsx(
                "text-[0.6rem] leading-tight",
                isActive ? "font-bold" : "font-normal"
              )}
            >
              {link.name}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
