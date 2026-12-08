import { Banknote, Globe, TrendingUp, type LucideIcon } from "lucide-react";

type Benefit = {
  icon: LucideIcon;
  title: string;
  paragraphs: string[];
  iconColor: string;
};

const BENEFITS: Benefit[] = [
  {
    icon: Banknote,
    title: "When do I get paid for my insights?",
    paragraphs: [
      "Finally, all of the funds reserved for your hyperlogue are distributed to participants based on the scores accumulated by their submissions.",
      "If the initiator of the hyperlogue had set up a participant contribution requirement, then they’ll receive a payment as well.",
    ],
    iconColor: "#509ab2",
  },
  {
    icon: TrendingUp,
    title: "Is this another Zero-Sum game?",
    paragraphs: [
      "Ideologi is a positive-sum game. Participants receive unbiased feedback, initiators gain crowd wisdom, and the entire community accesses collective intelligence.",
    ],
    iconColor: "#bc4085",
  },
  {
    icon: Globe,
    title: "Who would benefit from using Ideologi?",
    paragraphs: [
      "Online communities, enterprises, and governments can all use hyperlogues to gather clearer insight, increase engagement, and make more open decisions.",
    ],
    iconColor: "#df6532",
  },
];

export default function BenefitsSection() {
  return (
    <section className="relative w-full overflow-hidden bg-black px-4 py-24 text-white md:px-16 md:py-32">
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.04]"
        style={{
          backgroundImage:
            "linear-gradient(white 1px, transparent 1px), linear-gradient(90deg, white 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }}
        aria-hidden="true"
      />

      <div className="relative mx-auto max-w-6xl">
        <div className="mb-16 text-center md:mb-20">
          <h2 className="welcome-display text-3xl uppercase text-white sm:text-4xl md:text-5xl">
            Why Ideologi Works
          </h2>
          <div className="mx-auto mt-4 h-px w-24 bg-white/30" />
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {BENEFITS.map((benefit) => {
            const Icon = benefit.icon;
            return (
              <div
                key={benefit.title}
                className="group relative flex flex-col overflow-hidden rounded-3xl border border-white/10 bg-neutral-900 p-8 transition-all duration-500 hover:border-white/30"
              >
                <div
                  className="mb-8 flex h-20 w-20 items-center justify-center rounded-[2rem] transition-transform duration-500 group-hover:scale-110"
                  style={{ backgroundColor: benefit.iconColor }}
                >
                  <Icon className="h-9 w-9 text-white" strokeWidth={1.25} />
                </div>

                <h3 className="welcome-display mb-4 text-xl tracking-tight text-white sm:text-2xl">
                  {benefit.title}
                </h3>

                <div className="space-y-3">
                  {benefit.paragraphs.map((paragraph, index) => (
                    <p
                      key={index}
                      className="text-sm leading-relaxed text-white sm:text-base"
                    >
                      {paragraph}
                    </p>
                  ))}
                </div>

                <div className="mt-8 h-px w-12 bg-white/20 transition-all duration-500 group-hover:w-full" />
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
