"use client";

import { usePathname } from "next/navigation";
import Image from "next/image";
import Link from "next/link";

const AssistanceStageNav = () => {
    const pathname = usePathname();

    const statuses = [
        { name: "FAQ", href: "/assistance" },
        { name: "Support", href: "/assistance/support" },
    ];

    return (
        <div className=" bg-white w-full overflow-x-auto">
            <div className={`mx-auto pr-2`}>
                <div className="relative flex items-center gap-2 pl-2">
                    {!(pathname === "/hyperlogues") && (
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
                    )}
                    <div>
                        <div className="flex items-center gap-3">
                            <h1 className="text-xl font-bold text-gray-900">Assistance</h1>
                        </div>
                    </div>
                    <div className="flex ">
                        {statuses.map((status) => {
                            const isActive =
                                (status.href === "/assistance" &&
                                    pathname === "/assistance") ||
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

export default AssistanceStageNav;
