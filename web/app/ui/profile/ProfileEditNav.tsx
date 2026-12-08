"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import Image from "next/image";

const routes = [
  { name: "Alerts", href: "/profile/alerts" },
  { name: "Transactions", href: "/profile/transactions" },
  { name: "Saved Items", href: "/profile/saved" },
  { name: "Profile", href: "/profile/edit" },
  { name: "Account Settings", href: "/profile/settings" },
];

const ProfileEditNav = () => {
  const pathname = usePathname();
  const router = useRouter();

  return (
    <div className="bg-white min-w-0 flex-1">
      <div className={`mx-auto ${pathname === "/profile/edit" ? "pl-4" : "pl-2"} pr-2`}>
        <div className="relative flex items-center gap-2">
          <button
            onClick={() => router.push('/profile')}
            className="flex-shrink-0 p-2 ml-1 rounded-full border-2 border-transparent hover:border-black transition-colors"
          >
            <Image
              src="/assets/arrow.svg"
              alt="back"
              width={24}
              height={24}
              className="h-6 w-6"
            />
          </button>

          <h1 className="text-xl font-bold text-gray-900 whitespace-nowrap flex-shrink-0">My Info</h1>

          {/* Mobile: dropdown select */}
          <div className="sm:hidden flex-1 min-w-0">
            <select
              value={pathname}
              onChange={(e) => router.push(e.target.value)}
              className="w-full text-sm font-bold border-b-2 border-black bg-transparent py-1 focus:outline-none cursor-pointer"
            >
              {routes.map((route) => (
                <option key={route.href} value={route.href}>
                  {route.name}
                </option>
              ))}
            </select>
          </div>

          {/* Desktop: tab links */}
          <div className="hidden sm:flex overflow-x-auto">
            {routes.map((route) => {
              const isActive = pathname === route.href;
              return (
                <Link
                  key={route.name}
                  href={route.href}
                  className={`
                    relative py-4 text-sm font-bold transition-colors whitespace-nowrap px-4 md:px-8
                    ${isActive
                      ? "text-black border-b-2 border-black"
                      : "text-gray-500 hover:text-gray-600"
                    }
                  `}
                >
                  {route.name}
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProfileEditNav;
