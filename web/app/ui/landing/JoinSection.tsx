import Image from "next/image";
import Link from "next/link";
import type { MouseEvent } from "react";
import { ArrowRight, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { figtree } from "@/app/ui/fonts";
import { FLOATING_LOGOS } from "./floatingLogos";

type JoinSectionProps = {
  onCreateHyperlogue: (event: MouseEvent<HTMLAnchorElement>) => void;
};

export default function JoinSection({ onCreateHyperlogue }: JoinSectionProps) {
  return (
    <section className="relative overflow-hidden bg-black px-4 py-20 text-white md:px-16 md:py-28">
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.04]"
        style={{
          backgroundImage:
            "linear-gradient(white 1px, transparent 1px), linear-gradient(90deg, white 1px, transparent 1px)",
          backgroundSize: "48px 48px",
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
            className="absolute object-contain motion-reduce:animate-none"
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

      <div
        className="pointer-events-none absolute right-[8%] top-1/2 h-[420px] w-[420px] -translate-y-1/2 rounded-full opacity-20 blur-3xl"
        style={{
          background:
            "radial-gradient(circle, rgba(255,255,255,0.15) 0%, transparent 70%)",
        }}
        aria-hidden="true"
      />

      <div className="relative mx-auto flex max-w-6xl flex-col items-center gap-12 md:flex-row md:items-center md:gap-16">
        <div className="flex-1 space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/20 px-4 py-1.5">
            <LogIn className="h-3.5 w-3.5 text-white" />
            <span className="text-xs font-medium uppercase tracking-widest text-white">
              Get Started
            </span>
          </div>

          <h2 className="welcome-display text-2xl uppercase text-white sm:text-3xl md:text-4xl">
            How do I join a hyperlogue?
          </h2>
          <div className="mt-3 h-px w-16 bg-white/50" />

          <div className="max-w-lg space-y-4 text-base leading-relaxed text-white sm:text-lg">
            <p>
              Once the details of your hyperlogue are published, any member can
              submit an entry to participate.
            </p>
            <p>
              Since the collaborative methodology used for hyperlogues is
              designed to accommodate an unlimited number of entries, there
              are no limits as to how many members can join one. If there is an
              entry fee, the amount would be set by the initiator of the
              hyperlogue.
            </p>
          </div>

          <div className="flex flex-col gap-3 pt-2 sm:flex-row">
            <Button
              asChild
              variant="default"
              size="lg"
              className={`${figtree.className} border-none px-8 text-sm font-bold text-white hover:opacity-90`}
              style={{ backgroundColor: "#509ab2" }}
            >
              <Link href="/hyperlogues/create" onClick={onCreateHyperlogue}>
                Create Hyperlogue
              </Link>
            </Button>
            <Button
              asChild
              variant="default"
              size="lg"
              className={`${figtree.className} border-none px-8 text-sm font-bold text-white hover:opacity-90`}
              style={{ backgroundColor: "#bc4085" }}
            >
              <Link href="/hyperlogues">
                Explore Hyperlogues
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-center">
          <div className="relative">
            <div
              className="absolute inset-0 -m-6 rounded-full border border-white/10"
              aria-hidden="true"
            />
            <div
              className="absolute inset-0 -m-12 rounded-full border border-white/5"
              aria-hidden="true"
            />
            <Image
              src="/ideologi_color1.png"
              alt="Ideologi"
              width={280}
              height={280}
              className="relative h-auto w-56 rounded-2xl animate-[pulse-logo_4s_ease-in-out_infinite] motion-reduce:animate-none sm:w-64 md:w-72"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
