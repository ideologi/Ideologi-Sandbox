"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Image from "next/image";
import { Suspense, useState, type MouseEvent } from "react";
import FAQAccordion from "./ui/assistance/faqAccordion";
import HomeAuthButtons from "@/app/ui/auth/home-auth-buttons";
import LandingStageNav from "./ui/landing/landingStageNav";
import ContactPanel from "./ui/landing/contactPanel";
import HeroSection from "./ui/landing/HeroSection";
import FeatureSection from "./ui/landing/FeatureSection";
import HowItWorksSection from "./ui/landing/HowItWorksSection";
import JoinSection from "./ui/landing/JoinSection";
import ResultsSection from "./ui/landing/ResultsSection";
import BenefitsSection from "./ui/landing/BenefitsSection";
import ContactSection from "./ui/landing/ContactSection";
import {
  defaultSection,
  sectionContent,
  type RichText,
} from "./ui/landing/welcomeContent";
import { anybody } from "./ui/fonts";
import { useAuthPrompt } from "@/app/ui/auth/AuthModalProvider";
import { isPublicRoute } from "@/app/lib/auth/route-access";
import ClientTopNav from "@/components/nav/ClientTopNav";
import ResponsiveLogo from "@/components/nav/ResponsiveLogo";
import BottomTabs from "@/components/nav/bottom-tabs";

function renderRichText(value: RichText) {
  if (typeof value === "string") {
    return value;
  }

  return value.map((part, index) => {
    if (typeof part === "string") {
      return part;
    }

    if (part.italic) {
      return (
        <em key={index} className={part.bold ? "font-bold italic" : "italic"}>
          {part.text}
        </em>
      );
    }

    if (part.bold) {
      return (
        <strong key={index} className="font-bold">
          {part.text}
        </strong>
      );
    }

    return part.text;
  });
}

const CREATE_HYPERLOGUE_HREF = "/hyperlogues/create";

const links = [
  {
    name: "Activity",
    href: "/activity",
    icon: "/assets/activity.svg",
    lightIcon: "/assets/light_activity.svg",
    subpath: [
      "/activity",
      "/activity/share",
      "/activity/score",
      "/activity/preview",
    ],
  },
  {
    name: "Hyperlogues",
    href: "/hyperlogues",
    icon: "/assets/hyperlogues.svg",
    lightIcon: "/assets/light_hyperlogues.svg",
    subpath: [
      "/hyperlogues/in-progress",
      "/hyperlogues/posted",
      "/hyperlogues/create",
      "/hyperlogues/preview",
    ],
  },
  {
    name: "Community",
    href: "/community",
    icon: "/assets/members.svg",
    lightIcon: "/assets/light_members.svg",
    subpath: [
      "/community/following",
    ],
  },
  {
    name: "Assistance",
    href: "/assistance",
    icon: "/assets/support.svg",
    lightIcon: "/assets/light_support.svg",
    subpath: null,
  },
];

export default function HomePage() {
  // Manage current section with local state instead of URL params
  const [currentSection, setCurrentSection] = useState(defaultSection);

  const section = sectionContent[currentSection] ?? sectionContent[defaultSection];

  const pathname = usePathname();

  // Auth popup + bootstrap come from the global AuthModalProvider.
  const {
    ready,
    authenticated,
    isCreatingUser,
    hasEstablishedAccount,
    openLogin,
    openSignup,
    continueSession,
  } = useAuthPrompt();

  const handleSectionChange = (section: string) => {
    setCurrentSection(section);
  };

  const handleCreateHyperlogue = (event: MouseEvent<HTMLAnchorElement>) => {
    if (!authenticated && !isPublicRoute(CREATE_HYPERLOGUE_HREF)) {
      event.preventDefault();
      openLogin(CREATE_HYPERLOGUE_HREF);
    }
  };

  const authButtons = (
    <Suspense fallback={<Loader />}>
      <HomeAuthButtons
        ready={ready}
        authenticated={authenticated}
        isCreatingUser={isCreatingUser}
        hasEstablishedAccount={hasEstablishedAccount}
        onLogin={() => openLogin()}
        onSignup={() => openSignup()}
        onContinue={continueSession}
      />
    </Suspense>
  );

  return (
    <div className={`flex h-screen flex-col ${anybody.variable}`}>
      {authenticated && ready ? (
        <ClientTopNav />
      ) : (
        <header className="flex items-center mx-4 py-4">
          <div className="flex w-full items-center">
            <div className="flex items-center space-x-2 sm:space-x-4 pl-1 pr-2 lg:justify-between lg:w-2/5 w-full ">
              <ResponsiveLogo />
            </div>
          </div>
          <div className="flex items-center gap-2">
            {authButtons}
          </div>
        </header>
      )}
      <div className="flex flex-1 overflow-hidden">
        {/* Side Navigation — desktop only */}
        <aside className="hidden md:flex w-20 flex-col items-center justify-between pt-32 pb-6">
          <div className="flex flex-col items-center space-y-6">
            {links.map((link) => {
              return (
                <div
                  className="flex flex-col items-center justify-center"
                  key={link.name}
                >
                  <Link
                    href={link.href}
                    onClick={(event) => {
                      // When logged out, open the login popup for protected links.
                      if (!authenticated && !isPublicRoute(link.href)) {
                        event.preventDefault();
                        openLogin(link.href);
                      }
                    }}
                  >
                    <Image
                      src={
                        pathname === link.href ||
                        link.subpath?.includes(pathname)
                          ? link.icon
                          : link.lightIcon
                      }
                      alt={link.name}
                      width={50}
                      height={50}
                      priority={true}
                      className="w-10 h-10 font-bold"
                    />
                  </Link>
                  {pathname === link.href ||
                  link.subpath?.includes(pathname) ? (
                    <p className="text-[0.6rem] font-bold">{link.name}</p>
                  ) : null}
                </div>
              );
            })}
          </div>
          <Link
            href="/legal"
            className="px-2 text-center text-[0.6rem] leading-tight text-gray-400 transition-colors hover:text-gray-900"
          >
            Terms &amp; Policies
          </Link>
        </aside>
        <main className="flex-1 overflow-y-auto bg-white border-t border-b md:border-l border-gray-300 md:rounded-tl-lg pb-16 md:pb-0">
          <div className="w-full border-b border-gray-200 flex items-center sticky top-0 z-50 bg-white">
            <LandingStageNav
              currentSection={currentSection}
              onSectionChange={handleSectionChange}
            />
            {authenticated && ready ? (
              <div className="flex-shrink-0 px-2 sm:px-4 [&_button]:px-3 sm:[&_button]:px-14">
                {authButtons}
              </div>
            ) : null}
          </div>
          <div className="mb-8 welcome-body">
            {currentSection === defaultSection ? (
              <>
                <HeroSection
                  heading={section.heading}
                  tagline={section.tagline}
                  authenticated={authenticated}
                  onJoin={() => openSignup()}
                  onCreateHyperlogue={handleCreateHyperlogue}
                />
                <FeatureSection />
                <HowItWorksSection />
                <JoinSection onCreateHyperlogue={handleCreateHyperlogue} />
                <ResultsSection />
                <BenefitsSection />
                <ContactSection />
              </>
            ) : (
              <div className="w-full py-12 md:max-w-[65%] px-4 md:pl-16">
                {section.showHeading ? (
                  <h1 className="welcome-display mb-6 text-2xl uppercase text-gray-900">
                    {section.heading}
                  </h1>
                ) : (
                  <h1 className="sr-only">{section.heading}</h1>
                )}
                {section.tagline ? (
                  <p className="sr-only">{section.tagline}</p>
                ) : null}
                {section.hero ? (
                  <div className="mb-16">
                    <Image
                      src={section.hero.src}
                      alt={section.hero.alt}
                      width={section.hero.width}
                      height={section.hero.height}
                      priority={true}
                      className="h-auto w-full"
                      style={{
                        maxWidth: section.hero.displayWidth ?? section.hero.width,
                      }}
                    />
                  </div>
                ) : null}
                {section.blocks?.map((block, blockIndex) =>
                  block.kind === "prose" ? (
                    <div key={blockIndex}>
                      {block.paragraphs.map((paragraph, index) => (
                        <p key={index} className="mb-4 text-black">
                          {renderRichText(paragraph)}
                        </p>
                      ))}
                    </div>
                  ) : (
                    <div
                      key={blockIndex}
                      className="my-10 grid grid-cols-1 items-start gap-6 md:grid-cols-2"
                    >
                      <Image
                        src={block.image.src}
                        alt={block.image.alt}
                        width={block.image.width}
                        height={block.image.height}
                        className={`h-auto w-full rounded-md border border-gray-200 ${
                          block.imageSide === "right" ? "order-last" : ""
                        }`}
                        style={{ maxWidth: block.image.width }}
                      />
                      <div>
                        <h2 className="mb-4 text-xl font-bold text-gray-900">
                          {block.heading}
                        </h2>
                        {block.paragraphs.map((paragraph, index) => (
                          <p key={index} className="mb-4 text-black">
                            {renderRichText(paragraph)}
                          </p>
                        ))}
                      </div>
                    </div>
                  ),
                )}
                {currentSection === "contact" ? <ContactPanel /> : null}
                {section.rows.length > 0 ? (
                  <FAQAccordion
                    faqData={section.rows}
                    bodyClassName="text-black"
                    indentContent
                    boldQuestions
                  />
                ) : null}
              </div>
            )}
          </div>
        </main>
      </div>
      {/* Bottom Tab Bar — mobile only */}
      <BottomTabs />
    </div>
  );
}

function Loader() {
  return (
    <div className="fixed inset-0 flex items-center justify-center">
      <div className="bg-white rounded-xl p-6 w-96 space-y-4 shadow-md">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 rounded w-3/4 mx-auto"></div>
          <div className="h-16 w-16 bg-gray-200 rounded-full mx-auto"></div>
          <div className="h-10 bg-gray-200 rounded"></div>
          <div className="h-10 bg-gray-200 rounded"></div>
          <div className="h-4 bg-gray-200 rounded w-1/2 mx-auto"></div>
          <div className="h-4"></div>
        </div>
      </div>
    </div>
  );
}

// Placeholder component for Search
// (No longer needed in HomePage, handled by ClientTopNav)