import Image from "next/image";
import { lusitana } from "@/app/ui/fonts";

export default function IdeologiLogo() {
  return (
    <div
      className={`${lusitana.className} flex flex-row items-center leading-none text-white`}
    >
      <Image
        src="/ideologi-logo.png"
        alt="logo"
        width={12}
        height={12}
        className="h-12 w-12"
      />
    </div>
  );
}
