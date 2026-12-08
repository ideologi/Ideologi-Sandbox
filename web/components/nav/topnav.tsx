import ProfileNav from "./profilenav";
import { NotificationsWrapper } from "./notifications-wrapper";
import ResponsiveLogo from "./ResponsiveLogo";

import Search from "@/app/ui/search";
import { Suspense } from "react";
import NextActivityTimer from "../NextActivityTimer";

export default function TopNav() {
  return (
    <header className="flex items-center mx-4 py-4">
      <div className="flex w-full items-center space-x-2 sm:space-x-4">
        {/* <button onClick={onDrawerToggle}>
          <Image
            src={"/assets/menu_icon.svg"}
            alt="logo"
            width={132}
            height={60}
            priority={true}
            className="w-6 h-6 sm:hidden"
          />
        </button> */}
        <ResponsiveLogo />
        <div className="flex-1 min-w-0 max-w-md">
          <Suspense>
            <Search placeholder="Search" />
          </Suspense>
        </div>
      </div>
      <div className="flex gap-2 items-center">
        <NotificationsWrapper />
        <div className="hidden sm:block">
          <NextActivityTimer />
        </div>
        <ProfileNav />
        {/* <ServerProfileNav /> */}
      </div>
    </header>
  );
}

// import React from "react";
// import { Bell, Search } from "lucide-react";
// import { Input } from "@/components/ui/input";

// const TopNav = () => {
//   return (
//     <header className="flex items-center justify-between p-4 bg-white border-b">
//       <div className="flex items-center space-x-4">
//         <div className="text-2xl font-bold">IDEOLOGI</div>
//         <div className="relative w-64">
//           <Search
//             className="absolute left-2 top-1/2 transform -translate-y-1/2 text-gray-400"
//             size={20}
//           />
//           <Input
//             type="text"
//             placeholder="Search"
//             className="pl-10 pr-4 py-2 w-full rounded-md border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
//           />
//         </div>
//       </div>
//       <div className="flex items-center space-x-4">
//         <div className="flex items-center space-x-2 bg-gray-100 rounded-md px-3 py-1">
//           <span className="text-sm font-medium">Next Activity</span>
//           <span className="text-sm font-bold">10 days : 22 hrs : 06 min</span>
//         </div>
//         <Bell size={24} className="text-gray-600" />
//         <div className="w-8 h-8 rounded-full bg-gray-300"></div>
//       </div>
//     </header>
//   );
// };

// export default TopNav;
