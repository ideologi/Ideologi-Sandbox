"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";

export interface NavItem {
    name: string;
    key: string;
}

export const landingNavItems: NavItem[] = [
    { name: "Welcome", key: "welcome" },
    { name: "What’s a hyperlogue?", key: "hyperlogue" },
    { name: "Contact", key: "contact" },
];

interface LandingStageNavProps {
    currentSection: string;
    onSectionChange: (section: string) => void;
}

const LandingStageNav = ({ currentSection, onSectionChange }: LandingStageNavProps) => {
    const [menuOpen, setMenuOpen] = useState(false);
    const activeItem = landingNavItems.find((item) => item.key === currentSection);

    useEffect(() => {
        if (!menuOpen) {
            return;
        }

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                setMenuOpen(false);
            }
        };

        const desktop = window.matchMedia("(min-width: 640px)");
        const handleBreakpoint = () => {
            if (desktop.matches) {
                setMenuOpen(false);
            }
        };

        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        document.addEventListener("keydown", handleKeyDown);
        desktop.addEventListener("change", handleBreakpoint);

        return () => {
            document.body.style.overflow = previousOverflow;
            document.removeEventListener("keydown", handleKeyDown);
            desktop.removeEventListener("change", handleBreakpoint);
        };
    }, [menuOpen]);

    const handleSelect = (key: string) => {
        onSectionChange(key);
        setMenuOpen(false);
    };

    return (
        <div className="bg-white min-w-0 flex-1">
            <div className="mx-auto pr-2">
                <div className="relative flex items-center gap-2 pl-2">
                    <div className="hidden sm:block w-[45px] flex-shrink-0" />

                    {/* Mobile: burger menu */}
                    <div className="sm:hidden flex min-w-0 flex-1 items-center gap-2 py-3">
                        <button
                            type="button"
                            onClick={() => setMenuOpen(true)}
                            aria-label="Open section menu"
                            aria-expanded={menuOpen}
                            className="-ml-1 flex h-10 w-10 shrink-0 items-center justify-center text-black"
                        >
                            <Menu className="h-6 w-6" />
                        </button>
                        <span className="truncate text-sm font-bold">
                            {activeItem?.name}
                        </span>
                    </div>

                    {/* Desktop: tab buttons */}
                    <div className="hidden sm:flex">
                        {landingNavItems.map((item) => {
                            const isActive = item.key === currentSection;
                            return (
                                <button
                                    key={item.name}
                                    onClick={() => onSectionChange(item.key)}
                                    className={`
                                        relative py-4 text-sm font-bold transition-colors whitespace-nowrap px-4 md:px-8
                                        ${isActive
                                            ? "text-black border-b-2 border-black"
                                            : "text-gray-500 hover:text-gray-600"
                                        }`}
                                >
                                    {item.name}
                                </button>
                            );
                        })}
                    </div>
                </div>
            </div>

            {menuOpen ? (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-label="Sections"
                    className="fixed inset-0 z-50 flex flex-col bg-white"
                >
                    <div className="flex items-center justify-end px-2 py-3">
                        <button
                            type="button"
                            onClick={() => setMenuOpen(false)}
                            aria-label="Close section menu"
                            className="flex h-10 w-10 items-center justify-center text-black"
                        >
                            <X className="h-6 w-6" />
                        </button>
                    </div>
                    <nav className="flex flex-col px-6 pt-2">
                        {landingNavItems.map((item) => {
                            const isActive = item.key === currentSection;
                            return (
                                <button
                                    key={item.key}
                                    type="button"
                                    onClick={() => handleSelect(item.key)}
                                    aria-current={isActive ? "page" : undefined}
                                    className={`py-4 text-left text-xl font-bold ${isActive ? "text-black" : "text-gray-500"
                                        }`}
                                >
                                    {item.name}
                                </button>
                            );
                        })}
                        <Link
                            href="/legal"
                            onClick={() => setMenuOpen(false)}
                            className="mt-4 border-t border-gray-200 pt-6 text-left text-xl font-bold text-gray-500 transition-colors hover:text-black"
                        >
                            Terms &amp; Policies
                        </Link>
                    </nav>
                </div>
            ) : null}
        </div>
    );
};

export default LandingStageNav;
