"use client";

import Image from "next/image";
import Link from "next/link";

export default function ResponsiveLogo() {
  return (
    <div className="flex-shrink-0">
      <Link href="/" className="block">
        {/* Full logo - hidden on small screens, shown on sm and up */}
        <Image
          src={"/assets/logo.svg"}
          alt="logo"
          width={132}
          height={60}
          priority={true}
          className="h-10 w-auto hidden sm:block"
        />
        {/* Icon only - shown on small screens, hidden on sm and up */}
        <Image
          src={"/assets/logo_without_name.svg"}
          alt="logo"
          width={40}
          height={40}
          priority={true}
          className="h-10 w-10 block sm:hidden"
        />
      </Link>
    </div>
  );
}