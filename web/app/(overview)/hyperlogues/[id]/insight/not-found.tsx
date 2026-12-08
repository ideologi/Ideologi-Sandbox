import Link from "next/link";
import { FaceFrownIcon } from "@heroicons/react/24/outline";

export default function NotFound() {
  return (
    <main className="flex h-full flex-col items-center justify-center gap-4 py-16 px-6">
      <div className="flex flex-col items-center text-center max-w-md">
        <FaceFrownIcon className="w-16 h-16 text-black mb-4" />
        <h2 className="text-2xl font-semibold mb-2">Not Found</h2>
        <p className="text-ideologiTertiaryGray mb-4">
          Could not find the requested resource. If you think this is an error, please contact support.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 mt-2">
          <Link
            href="/hyperlogues"
            className="flex h-10 items-center justify-center rounded-lg bg-black px-6 py-2 text-sm font-medium text-white transition-colors hover:bg-opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ideologiYellow"
          >
            Back to Hyperlogues
          </Link>
          <Link
            href="/hyperlogues/create"
            className="flex h-10 items-center justify-center rounded-lg border border-ideologiTertiaryGray px-6 py-2 text-sm font-medium text-ideologiTertiaryGray transition-colors hover:bg-ideologiHoverGray"
          >
            Create New Hyperlogue
          </Link>
        </div>
      </div>
    </main>
  );
}
