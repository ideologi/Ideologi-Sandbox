"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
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
    subpath: [
      "/community/following",
    ],
  },
  {
    name: "Assistance",
    href: "/assistance",
    icon: "/assets/support.svg",
    lightIcon: "/assets/light_support.svg",
    subpath: null,
  },
];

export default function NavLinks() {
  const pathname = usePathname();
  const { authenticated, openLogin } = useAuthPrompt();

  return (
    <>
      {links.map((link) => {
        return (
          <div
            className="flex flex-col items-center justify-center"
            key={link.name}
          >
            <Link
              href={link.href}
              onClick={(event) => {
                // When logged out, open the login popup for protected links.
                if (!authenticated && !isPublicRoute(link.href)) {
                  event.preventDefault();
                  openLogin(link.href);
                }
              }}
            >
              <Image
                src={
                  pathname === link.href || link.subpath?.includes(pathname)
                    ? link.icon
                    : link.lightIcon
                }
                alt={link.name}
                width={50}
                height={50}
                priority={true}
                className="w-8 h-8 font-bold"
              />
            </Link>
            {pathname === link.href || link.subpath?.includes(pathname) ? (
              <p className="text-[0.6rem] font-bold">{link.name}</p>
            ) : null}
          </div>
        );
      })}
    </>
  );
}
