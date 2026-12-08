"use client";

import { usePathname } from "next/navigation";
import Image from "next/image";
import Link from "next/link";

const HyperlogueStageNav = () => {
  const pathname = usePathname();
  return (
    <div className=" bg-white w-full overflow-x-auto">
      <div className={`mx-auto ${pathname === "/hyperlogues" ? "pl-4" : "pl-2"} pr-2`}>
        <div className="relative flex items-center gap-2 pl-2">
        {!(pathname === "/hyperlogues") && (
            <button onClick={() => window.history.back()} className="flex-shrink-0 p-2 rounded-full border-2 border-transparent hover:border-black transition-colors">
            <Image
              src="/assets/arrow.svg"
              alt="back"
              width={24}
              height={24}
              className="h-6 w-6"
            />
            </button>
          )}
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-xl font-bold text-gray-900 py-4">Profile</h1>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default HyperlogueStageNav;
