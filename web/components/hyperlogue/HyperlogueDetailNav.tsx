"use client";

import { usePathname } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  HyperlogueNavigationSource,
  hyperlogueBackHref,
} from "@/app/lib/types/navigation";

interface HyperlogueStageNavProps {
  showSubmitButton?: boolean;
  onSubmit?: () => void;
  isSubmitting?: boolean;
  isInitiator?: boolean;
  source?: HyperlogueNavigationSource;
  profileId?: string;
}

const HyperlogueStageNav = ({ 
  showSubmitButton = false, 
  onSubmit, 
  isSubmitting = false,
  isInitiator = false,
  source,
  profileId
}: HyperlogueStageNavProps) => {
  const pathname = usePathname();
  const backHref = hyperlogueBackHref(source, profileId);

  const statuses = [
    // { name: "Open", href: "/hyperlogues" },
    // { name: "In-Progress", href: "/hyperlogues/in-progress" },
    // { name: "Posted", href: "/hyperlogues/posted" },
  ];

  return (
    <div className=" relative sticky top-0 w-full z-40 overflow-x-auto bg-white">
      <div className="mx-auto px-2">
        <div className="relative flex items-center gap-2 pl-2 w-full justify-between">
          <div className="flex items-center gap-3 ">
            <Link href={backHref} className="flex-shrink-0 p-2 rounded-full border-2 border-transparent hover:border-black transition-colors">
              <Image
                src="/assets/arrow.svg"
                alt="back"
                width={24}
                height={24}
                className="h-6 w-6"
              />
            </Link>
            <h1 className="flex text-xl font-bold text-gray-900">Hyperlogue Details</h1>
          </div>
          
          {showSubmitButton && isInitiator && (
            <div className="flex items-center gap-4 mr-4">
              <Button 
                onClick={onSubmit}
                disabled={isSubmitting}
                className="bg-gray-900 text-white hover:bg-gray-800"
              >
                {isSubmitting ? "Submitting..." : "Submit"}
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default HyperlogueStageNav;
