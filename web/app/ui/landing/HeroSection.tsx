"use client";

import Image from "next/image";
import Link from "next/link";
import type { MouseEvent } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  Brain,
  Lightbulb,
  MessageCircle,
  Network,
  Share2,
  User,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { EthIcon } from "@/components/icons/EthIcon";
import { figtree } from "@/app/ui/fonts";

type HeroSectionProps = {
  heading: string;
  tagline?: string;
  authenticated: boolean;
  onJoin: () => void;
  onCreateHyperlogue: (event: MouseEvent<HTMLAnchorElement>) => void;
};

const BRAND_COLORS = ["#509ab2", "#bc4085", "#df6532", "#9478a1"] as const;

type HiveNode = { id: string; x: number; y: number; color: string };
type HiveEdge = { from: string; to: string; delay: number };

// The hub sits under the spinning hero logo; edge delays are hop distance from it.
const HUB_NODE: HiveNode = { id: "hub", x: 82, y: 42, color: "#374151" };

const HIVE_NODES: HiveNode[] = [
  { id: "n1", x: 6, y: 10, color: BRAND_COLORS[0] },
  { id: "n2", x: 26, y: 10, color: BRAND_COLORS[1] },
  { id: "n3", x: 46, y: 10, color: BRAND_COLORS[2] },
  { id: "n4", x: 66, y: 10, color: BRAND_COLORS[3] },
  { id: "n5", x: 6, y: 42, color: BRAND_COLORS[1] },
  { id: "n6", x: 26, y: 42, color: BRAND_COLORS[0] },
  { id: "n7", x: 46, y: 42, color: BRAND_COLORS[3] },
  { id: "n8", x: 66, y: 42, color: BRAND_COLORS[2] },
  { id: "n9", x: 6, y: 74, color: BRAND_COLORS[2] },
  { id: "n10", x: 26, y: 74, color: BRAND_COLORS[3] },
  { id: "n11", x: 46, y: 74, color: BRAND_COLORS[0] },
  { id: "n12", x: 66, y: 74, color: BRAND_COLORS[1] },
];

const HIVE_EDGES: HiveEdge[] = [
  { from: "hub", to: "n4", delay: 0 },
  { from: "hub", to: "n8", delay: 0 },
  { from: "hub", to: "n12", delay: 0 },
  { from: "n4", to: "n8", delay: 0.5 },
  { from: "n8", to: "n12", delay: 0.5 },
  { from: "n4", to: "n3", delay: 0.5 },
  { from: "n8", to: "n7", delay: 0.5 },
  { from: "n12", to: "n11", delay: 0.5 },
  { from: "n3", to: "n7", delay: 1.0 },
  { from: "n7", to: "n11", delay: 1.0 },
  { from: "n3", to: "n2", delay: 1.0 },
  { from: "n7", to: "n6", delay: 1.0 },
  { from: "n11", to: "n10", delay: 1.0 },
  { from: "n2", to: "n6", delay: 1.5 },
  { from: "n6", to: "n10", delay: 1.5 },
  { from: "n2", to: "n1", delay: 1.5 },
  { from: "n6", to: "n5", delay: 1.5 },
  { from: "n10", to: "n9", delay: 1.5 },
  { from: "n8", to: "n3", delay: 0.5 },
  { from: "n8", to: "n11", delay: 0.5 },
  { from: "n7", to: "n2", delay: 1.0 },
  { from: "n7", to: "n10", delay: 1.0 },
  { from: "n6", to: "n11", delay: 1.5 },
];

const HIVE_NODES_BY_ID = new Map(
  [...HIVE_NODES, HUB_NODE].map((node) => [node.id, node]),
);

const HIVE_LINES = HIVE_EDGES.flatMap((edge) => {
  const from = HIVE_NODES_BY_ID.get(edge.from);
  const to = HIVE_NODES_BY_ID.get(edge.to);
  return from && to ? [{ from, to, delay: edge.delay }] : [];
});

const MIND_ICONS: {
  icon: LucideIcon;
  top: string;
  left: string;
  delay: number;
  size: string;
  color: string;
}[] = [
  { icon: Brain, top: "18%", left: "14%", delay: 0, size: "h-8 w-8", color: BRAND_COLORS[0] },
  { icon: Network, top: "50%", left: "42%", delay: 1.2, size: "h-7 w-7", color: BRAND_COLORS[2] },
  { icon: Share2, top: "80%", left: "18%", delay: 0.8, size: "h-7 w-7", color: BRAND_COLORS[1] },
  { icon: Brain, top: "16%", left: "82%", delay: 0.6, size: "h-7 w-7", color: BRAND_COLORS[3] },
  { icon: Network, top: "82%", left: "84%", delay: 1.6, size: "h-7 w-7", color: BRAND_COLORS[0] },
];

const CODE_SNIPPETS = [
  { text: "// brainstorm", top: "22%", left: "3%", delay: 0, duration: 6 },
  { text: "> share insight", top: "52%", left: "3%", delay: 1.2, duration: 7 },
  { text: "// consensus reached", top: "92%", left: "40%", delay: 2.0, duration: 7.5 },
  { text: "> evaluate", top: "12%", left: "78%", delay: 0.8, duration: 6.5 },
  { text: "// reward", top: "84%", left: "80%", delay: 1.5, duration: 7 },
];

const IDEA_ICONS: {
  icon: LucideIcon;
  top: string;
  left: string;
  delay: number;
  color: string;
}[] = [
  { icon: Lightbulb, top: "16%", left: "72%", delay: 0, color: BRAND_COLORS[2] },
  { icon: MessageCircle, top: "80%", left: "70%", delay: 0.7, color: BRAND_COLORS[3] },
  { icon: Lightbulb, top: "8%", left: "92%", delay: 1.2, color: BRAND_COLORS[1] },
  { icon: MessageCircle, top: "88%", left: "92%", delay: 0.4, color: BRAND_COLORS[0] },
];

const ETH_ACCENTS = [
  { top: "5%", left: "5%", size: 26, delay: 0, duration: 3.2 },
  { top: "92%", left: "72%", size: 22, delay: 1.5, duration: 4.2 },
  { top: "6%", left: "88%", size: 24, delay: 0.8, duration: 3.8 },
  { top: "90%", left: "92%", size: 20, delay: 1.2, duration: 4.5 },
];

const BETA_SUFFIX = /\s*\(beta\)\s*$/i;

const heroButtonClassName = `${figtree.className} border-none px-8 text-sm font-bold text-white hover:opacity-90`;

function GlitchEth({
  top,
  left,
  size,
  delay,
  duration,
  reduceMotion,
}: {
  top: string;
  left: string;
  size: number;
  delay: number;
  duration: number;
  reduceMotion: boolean;
}) {
  return (
    <motion.div
      className="absolute text-black"
      style={{ top, left, width: size, height: size * 1.63 }}
      initial={{ opacity: 0 }}
      animate={
        reduceMotion
          ? { opacity: 0.1 }
          : {
              opacity: [0.03, 0.14, 0.05, 0.1, 0.02],
              x: [0, 1, -1, 0, 0],
              y: [0, -1, 0, 1, 0],
              scale: [1, 1.03, 0.98, 1.01, 1],
            }
      }
      transition={
        reduceMotion
          ? undefined
          : { duration, delay, repeat: Infinity, ease: "linear" }
      }
    >
      <EthIcon className="h-full w-full" />
    </motion.div>
  );
}

function HeroHeading({ heading }: { heading: string }) {
  if (!BETA_SUFFIX.test(heading)) {
    return <>{heading}</>;
  }

  return (
    <>
      {heading.replace(BETA_SUFFIX, "")}
      <span className="text-[0.7em] lowercase">(beta)</span>
    </>
  );
}

export default function HeroSection({
  heading,
  tagline,
  authenticated,
  onJoin,
  onCreateHyperlogue,
}: HeroSectionProps) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <section className="relative overflow-hidden border-b border-gray-200 bg-white">
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <svg
          className="absolute inset-0 h-full w-full"
          preserveAspectRatio="none"
          viewBox="0 0 100 100"
        >
          {HIVE_LINES.map((line, index) => (
            <line
              key={index}
              x1={line.from.x}
              y1={line.from.y}
              x2={line.to.x}
              y2={line.to.y}
              stroke={line.from.color}
              strokeWidth={0.12}
              strokeDasharray="0.5 0.5"
              className="animate-[hive-flow_3s_linear_infinite] motion-reduce:animate-none"
              style={{ animationDelay: `${line.delay}s` }}
              opacity={0.25}
            />
          ))}
        </svg>

        {HIVE_NODES.map((node, index) => (
          <div
            key={node.id}
            className="absolute -translate-x-1/2 -translate-y-1/2"
            style={{ top: `${node.y}%`, left: `${node.x}%` }}
          >
            <div
              className="flex h-8 w-8 items-center justify-center rounded-full border-2 bg-white/90 shadow-sm animate-[node-breathe_4s_ease-in-out_infinite] motion-reduce:animate-none"
              style={{
                animationDelay: `${index * 0.25}s`,
                borderColor: node.color,
                color: node.color,
              }}
            >
              <User className="h-4 w-4" strokeWidth={1.5} />
            </div>
          </div>
        ))}
      </div>

      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        {MIND_ICONS.map((mind, index) => {
          const Icon = mind.icon;
          return (
            <div
              key={index}
              className="absolute animate-[mind-pulse_5s_ease-in-out_infinite] motion-reduce:animate-none"
              style={{
                top: mind.top,
                left: mind.left,
                animationDelay: `${mind.delay}s`,
                color: mind.color,
              }}
            >
              <Icon className={mind.size} strokeWidth={1.25} />
            </div>
          );
        })}
      </div>

      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        {CODE_SNIPPETS.map((snippet) => (
          <div
            key={snippet.text}
            className="absolute font-mono text-xs text-black animate-[code-drift_var(--dur)_ease-in-out_infinite] motion-reduce:animate-none"
            style={{
              top: snippet.top,
              left: snippet.left,
              animationDelay: `${snippet.delay}s`,
              ["--dur" as string]: `${snippet.duration}s`,
            }}
          >
            {snippet.text}
          </div>
        ))}
      </div>

      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        {IDEA_ICONS.map((idea, index) => {
          const Icon = idea.icon;
          return (
            <div
              key={index}
              className="absolute animate-[idea-glow_4s_ease-in-out_infinite] motion-reduce:animate-none"
              style={{
                top: idea.top,
                left: idea.left,
                animationDelay: `${idea.delay}s`,
                color: idea.color,
              }}
            >
              <Icon className="h-5 w-5" strokeWidth={1.5} />
            </div>
          );
        })}
      </div>

      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        {ETH_ACCENTS.map((accent, index) => (
          <GlitchEth
            key={index}
            top={accent.top}
            left={accent.left}
            size={accent.size}
            delay={accent.delay}
            duration={accent.duration}
            reduceMotion={!!shouldReduceMotion}
          />
        ))}
      </div>

      <div
        className="pointer-events-none absolute inset-0 bg-white/60 [mask-image:radial-gradient(ellipse_at_82%_50%,black,transparent_25%)]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-0 bg-white/30 [mask-image:radial-gradient(ellipse_at_left_center,black,transparent_65%)]"
        aria-hidden="true"
      />

      <div className="relative mx-auto flex max-w-6xl flex-col items-start gap-12 px-4 py-16 md:flex-row md:items-center md:py-24">
        <div className="flex-1 space-y-6 text-left">
          <div className="welcome-display text-2xl uppercase text-gray-900 sm:text-3xl">
            Ideologi
          </div>
          <h1 className="welcome-display text-3xl uppercase text-gray-900 sm:text-4xl md:text-5xl">
            <HeroHeading heading={heading} />
          </h1>
          {tagline ? (
            <p className="max-w-2xl text-lg text-black sm:text-xl md:text-2xl">
              {tagline}
            </p>
          ) : null}
          <div className="flex flex-col gap-3 sm:flex-row">
            {authenticated ? (
              <Button
                asChild
                variant="default"
                size="lg"
                className={heroButtonClassName}
                style={{ backgroundColor: "#509ab2" }}
              >
                <Link href="/hyperlogues/create" onClick={onCreateHyperlogue}>
                  Create Hyperlogue
                </Link>
              </Button>
            ) : (
              <>
                <Button
                  type="button"
                  variant="default"
                  size="lg"
                  className={heroButtonClassName}
                  style={{ backgroundColor: "#509ab2" }}
                  onClick={onJoin}
                >
                  Join Ideologi
                </Button>
                <Button
                  asChild
                  variant="default"
                  size="lg"
                  className={heroButtonClassName}
                  style={{ backgroundColor: "#bc4085" }}
                >
                  <Link href="/hyperlogues">Explore Hyperlogues</Link>
                </Button>
              </>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-center self-center md:ml-8 md:-translate-y-12 md:translate-x-11">
          <div className="will-change-transform">
            <Image
              src="/ideologi-logo_hero.png"
              alt="Ideologi"
              width={240}
              height={240}
              priority
              className="h-auto w-36 animate-[spin-clockwise_20s_linear_infinite] sm:w-[168px] motion-reduce:animate-none"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
