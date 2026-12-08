"use client";

import { MoveLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import Image from "next/image";

interface BreadcrumbProps {
  title: string;
  backUrl?: string;
}

const InPageNav = ({ title, backUrl = "/" }: BreadcrumbProps) => {
  const router = useRouter();
  return (
    <nav className="flex items-center p-2">
      <div className="flex items-center gap-2 text-gray-900">
        <div
          onClick={() => router.back()}
          className="flex-shrink-0 p-2 rounded-full border-2 border-transparent hover:border-black transition-colors"
        >
          {/* <MoveLeft size={20} className="text-gray-500" /> */}

          <Image
            src={"/assets/arrow.svg"}
            alt="red"
            width={20}
            height={20}
            className="h-6 w-6 text-blank font-bold"
          />
        </div>

        <h1 className="text-xl font-bold text-gray-900 pl-1">{title}</h1>
      </div>
    </nav>
  );
};

export default InPageNav;

// import { clsx } from "clsx";
// import Link from "next/link";
// import { ChevronLeft } from "lucide-react";

// interface Breadcrumb {
//   label: string;
//   href: string;
//   active?: boolean;
// }

// interface BreadcrumbNavigationProps {
//   breadcrumbs: Breadcrumb[];
// }

// export default function BreadcrumbNavigation({
//   breadcrumbs,
// }: BreadcrumbNavigationProps) {
//   return (
//     <nav aria-label="Breadcrumb" className="w-full">
//       <ol className="flex items-center space-x-4 border-b border-gray-200 pb-4">
//         <li>
//           <Link
//             href={breadcrumbs[breadcrumbs.length - 2]?.href || "/"}
//             className="text-gray-500 hover:text-gray-700"
//           >
//             <ChevronLeft className="h-6 w-6" />
//             <span className="sr-only">Back</span>
//           </Link>
//         </li>
//         {breadcrumbs.map((breadcrumb, index) => (
//           <li
//             key={breadcrumb.href}
//             className={clsx(
//               "flex items-center",
//               index === breadcrumbs.length - 1
//                 ? "text-gray-900"
//                 : "text-gray-500"
//             )}
//           >
//             <Link
//               href={breadcrumb.href}
//               className="text-2xl font-semibold hover:text-gray-700"
//             >
//               {breadcrumb.label}
//             </Link>
//           </li>
//         ))}
//       </ol>
//     </nav>
//   );
// }

// // Example usage
// export function Example() {
//   const breadcrumbs = [
//     { label: "Home", href: "/" },
//     { label: "Hyperlogue Insights", href: "/insights", active: true },
//   ];

//   return <BreadcrumbNavigation breadcrumbs={breadcrumbs} />;
// }
