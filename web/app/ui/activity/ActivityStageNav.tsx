"use client";

import { usePathname, useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";

const statuses = [
  { name: "Start", href: "/activity" },
  { name: "Share", href: "/activity/share" },
  { name: "Score", href: "/activity/score" },
];

const ActivityStageNav = () => {
  const pathname = usePathname();
  const router = useRouter();

  return (
    <div className="bg-white min-w-0 flex-1">
      <div className={`mx-auto ${pathname === "/activity" ? "pl-4" : "pl-2"} pr-2`}>
        <div className="relative flex items-center gap-2">
          {pathname !== "/activity" ? (
            <button
              onClick={() => window.history.back()}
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
          ) : (
            <div className="hidden sm:block w-[39px]" />
          )}

          <h1 className="text-xl font-bold text-gray-900 whitespace-nowrap flex-shrink-0">My Activity</h1>

          {/* Mobile: dropdown select */}
          <div className="sm:hidden flex-1 min-w-0">
            <select
              value={pathname}
              onChange={(e) => router.push(e.target.value)}
              className="w-full text-sm font-bold border-b-2 border-black bg-transparent py-1 focus:outline-none cursor-pointer"
            >
              {statuses.map((s) => (
                <option key={s.href} value={s.href}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          {/* Desktop: tab links */}
          <div className="hidden sm:flex overflow-x-auto">
            {statuses.map((status) => {
              const isActive =
                (status.href === "/activity" && pathname === "/activity") ||
                pathname === status.href;
              return (
                <Link
                  key={status.name}
                  href={status.href}
                  className={`
                    relative py-4 text-sm font-bold transition-colors whitespace-nowrap px-4 md:px-8
                    ${isActive
                      ? "text-black border-b-2 border-black"
                      : "text-gray-500 hover:text-gray-600"
                    }
                  `}
                >
                  {status.name}
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ActivityStageNav;
