// "use client";

// import { useState, useEffect } from "react";
// import dynamic from "next/dynamic";
// import "@uiw/react-markdown-preview/markdown.css";

// const MDPreview = dynamic(
//   () => import("@uiw/react-markdown-preview").then((mod) => mod.default),
//   { ssr: false }
// );

// export default function DescriptionReader({
//   description,
// }: {
//   description: string;
// }) {
//   const [mounted, setMounted] = useState(false);

//   useEffect(() => {
//     setMounted(true);
//   }, []);

//   if (!mounted) {
//     return null;
//   }

//   return (
//     <div className="mb-4">
//       <MDPreview
//         source={description}
//         style={{
//           backgroundColor: "transparent",
//           color: "inherit",
//         }}
//         wrapperElement={{
//           "data-color-mode": "light",
//         }}
//       />
//     </div>
//   );
// }

"use client";

import { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import "@uiw/react-markdown-preview/markdown.css";
import { rehypeSanitizePlugin } from "@/app/lib/sanitization";

const MDPreview = dynamic(
  () => import("@uiw/react-markdown-preview").then((mod) => mod.default),
  { ssr: false }
);

export default function DescriptionReader({
  description,
}: {
  description: string;
}) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setMounted(true);
    }, 300); // Short delay to ensure the title is visible first

    return () => clearTimeout(timer);
  }, []);

  if (!mounted) {
    return <DescriptionPlaceholder />;
  }

  return (
    <div className="mb-4 transition-opacity duration-300 ease-in-out opacity-100">
      <MDPreview
        source={description}
        style={{
          backgroundColor: "transparent",
          color: "inherit",
        }}
        wrapperElement={{
          "data-color-mode": "light",
        }}
        rehypePlugins={[rehypeSanitizePlugin]}
      />
    </div>
  );
}

function DescriptionPlaceholder() {
  return (
    <div className="animate-pulse">
      <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
      <div className="h-4 bg-gray-200 rounded w-1/2 mb-2"></div>
      <div className="h-4 bg-gray-200 rounded w-5/6"></div>
    </div>
  );
}
