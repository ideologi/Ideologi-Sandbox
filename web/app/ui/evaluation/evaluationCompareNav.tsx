"use client";

import { usePathname } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";

interface EvaulationNavProps {
  currentPair: number;
  totalPairs: number;
  onPairChange: (index: number) => void;
}

const EvaulationNav = ({ currentPair, totalPairs, onPairChange }: EvaulationNavProps) => {
  const statuses = Array.from({ length: totalPairs }, (_, i) => ({
    name: `Match ${i + 1}`,
    href: "#",
  }));

  return (
    <div className="bg-white w-full overflow-x-auto">
      <div className="flex mx-auto px-2 justify-between">
        <div className="relative flex flex-row items-center gap-2 pl-2">
          <Link href="/activity" className="flex-shrink-0 p-2 rounded-full border-2 border-transparent hover:border-black transition-colors">
            <Image
              src="/assets/arrow.svg"
              alt="back"
              width={24}
              height={24}
              className="h-6 w-6"
            />
          </Link>
          <div className="flex flex-row items-center gap-3">
            <div className="flex items-center gap-3">
              <h1 className="text-xl font-bold text-gray-900">Hyperlogue Evaluation</h1>
            </div>
            <div className="flex flex-row items-center gap-3">
              <nav className="flex flex-row space-x-4" aria-label="Tabs">
                {statuses.map((status, index) => (
                  <button
                    key={status.name}
                    onClick={() => onPairChange(index)}
                    disabled={true}
                    className={`
                      relative py-4 text-sm font-bold transition-colors whitespace-nowrap px-4 md:px-8
                      ${index === currentPair
                        ? "text-black border-b-2 border-black"
                        : "text-gray-500 hover:text-gray-600"
                      }
                    `}
                  >
                    {status.name}
                  </button>
                ))}
              </nav>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default EvaulationNav;
