import Image from "next/image";
import { Eye, Network, Shuffle, type LucideIcon } from "lucide-react";
import { FLOATING_LOGOS } from "./floatingLogos";

type Feature = {
  icon: LucideIcon;
  title: string;
  description: string;
  iconColor: string;
};

const FEATURES: Feature[] = [
  {
    icon: Eye,
    title: "Blind Evaluation",
    description:
      "Only participants are allowed to evaluate entries from other participants. Even the initiator of the hyperlogue is denied access to the entries and their ongoing evaluation until the hyperlogue is completed.",
    iconColor: "#bc4085",
  },
  {
    icon: Network,
    title: "Distributed Workload",
    description:
      "The task of evaluating the entire stack of entries in a hyperlogue is divided up equally among participants to ease their individual workload and ensure that every entry is reviewed by multiple parties.",
    iconColor: "#df6532",
  },
  {
    icon: Shuffle,
    title: "Comparative Ranking",
    description:
      "Each entry is matched up and scored against other entries multiple times to create a statistically-inferred rank. As a true marketplace of ideas, explicit comparison is the only measure for discovering value.",
    iconColor: "#9478a1",
  },
];

export default function HowItWorksSection() {
  return (
    <section className="relative w-full overflow-hidden bg-black px-4 py-24 text-white md:px-16 md:py-32">
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.05]"
        style={{
          backgroundImage:
            "radial-gradient(circle at 25% 25%, white 1px, transparent 1px), radial-gradient(circle at 75% 75%, white 1px, transparent 1px)",
          backgroundSize: "64px 64px",
        }}
        aria-hidden="true"
      />

      <div
        className="pointer-events-none absolute left-1/4 top-0 h-[400px] w-[400px] -translate-x-1/2 rounded-full opacity-10 blur-[120px]"
        style={{
          background:
            "radial-gradient(circle, rgba(255,255,255,0.25) 0%, transparent 70%)",
        }}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute bottom-0 right-1/4 h-[400px] w-[400px] translate-x-1/2 rounded-full opacity-10 blur-[120px]"
        style={{
          background:
            "radial-gradient(circle, rgba(255,255,255,0.2) 0%, transparent 70%)",
        }}
        aria-hidden="true"
      />

      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        {FLOATING_LOGOS.map((logo, index) => (
          <Image
            key={index}
            src="/ideologi-logo-white.png"
            alt=""
            width={logo.size}
            height={logo.size}
            className="absolute object-contain opacity-[0.08] motion-reduce:animate-none"
            style={{
              top: logo.top,
              left: logo.left,
              width: logo.size,
              height: logo.size,
              animation: `${logo.animation} ${logo.duration} ease-in-out ${logo.delay} infinite`,
            }}
          />
        ))}
      </div>

      <div className="relative mx-auto max-w-6xl">
        <div className="mb-16 text-left">
          <h2 className="welcome-display text-3xl uppercase text-white sm:text-4xl md:text-5xl">
            How does a hyperlogue work?
          </h2>
          <div className="mt-4 h-px w-24 bg-white/30" />
          <p className="mt-6 max-w-2xl text-base leading-relaxed text-white sm:text-lg">
            Once your hyperlogue begins, participants begin working in concert
            with each other evaluating entries and providing feedback. Here are
            a few key features that make sure that it&apos;s a productive
            experience for everyone.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <div
                key={feature.title}
                className="group relative flex h-full min-h-[420px] flex-col justify-between overflow-hidden rounded-3xl border-2 border-gray-200 bg-neutral-100 p-8 transition-all duration-500 hover:border-[var(--icon-color)] hover:shadow-lg"
                style={{ ["--icon-color" as string]: feature.iconColor }}
              >
                <Image
                  src="/ideologi-logo-white.png"
                  alt=""
                  width={240}
                  height={240}
                  className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rotate-12 object-contain opacity-[0.04] transition-transform duration-700 group-hover:rotate-0 group-hover:scale-110"
                  aria-hidden="true"
                />

                <div>
                  <div className="flex items-start justify-between">
                    <div
                      className="flex h-16 w-16 items-center justify-center rounded-2xl text-white transition-transform duration-300 group-hover:scale-110"
                      style={{ backgroundColor: feature.iconColor }}
                    >
                      <Icon className="h-8 w-8" strokeWidth={1.25} />
                    </div>
                  </div>

                  <h3 className="welcome-display mt-10 text-xl tracking-tight text-gray-900">
                    {feature.title}
                  </h3>

                  <p className="mt-5 text-sm leading-relaxed text-gray-600 sm:text-base">
                    {feature.description}
                  </p>
                </div>

                <div className="mt-8 h-px w-16 bg-gray-300 transition-all duration-500 group-hover:w-full" />
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
