import Image from "next/image";
import { Users, type LucideIcon } from "lucide-react";
import { EthIcon } from "@/components/icons/EthIcon";
import { UsdcIcon } from "@/components/icons/UsdcIcon";

type FeatureIcon =
  | { kind: "image"; src: string }
  | { kind: "currencies" }
  | { kind: "lucide"; icon: LucideIcon };

type Feature = {
  icon: FeatureIcon;
  title: string;
  paragraphs: string[];
  chipColor: string;
};

const FEATURES: Feature[] = [
  {
    icon: { kind: "image", src: "/ideologi-logo-white.png" },
    title: "What is Ideologi?",
    paragraphs: [
      "Ideologi (pronounced “ideology”) is a new social media platform that turns group brainstorming into an entertaining and enlightening experience for participants and organizers seeking the best answers to any inquiry.",
      "It’s been designed from the ground up to break through the noise of online communication, while creating new possibilities for collaborative work, co-creative discovery, and high-speed consensus generation.",
    ],
    chipColor: "#df6532",
  },
  {
    icon: { kind: "currencies" },
    title: "Is Ideologi free to join?",
    paragraphs: [
      "Membership is free, but the rewards for participation are limitless.",
      "As soon as you sign up, you’re provided a private digital wallet so that the rewards you earn for participation can be instantly redeemed at your convenience. Money, digital currencies, and even discounts for other products and services are all possible assets you can earn with your input.",
    ],
    chipColor: "#9478a1",
  },
  {
    icon: { kind: "lucide", icon: Users },
    title: "Can anyone organize a brainstorming session?",
    paragraphs: [
      "As a member, you have the power to summon the collective intelligence of the entire community.",
      "Any member can start a brainstorming session—which we call a hyperlogue—by posting its details on the platform, along with any funds to be awarded and the time limits for completing your tasks.",
    ],
    chipColor: "#509ab2",
  },
];

function FeatureChipIcon({ icon }: { icon: FeatureIcon }) {
  switch (icon.kind) {
    case "image":
      return (
        <Image
          src={icon.src}
          alt="Ideologi"
          width={28}
          height={28}
          className="h-7 w-7 object-contain"
        />
      );
    case "currencies":
      return (
        <div className="flex items-center gap-0.5">
          <EthIcon className="h-5 w-5" />
          <UsdcIcon className="h-5 w-5" />
        </div>
      );
    case "lucide": {
      const Icon = icon.icon;
      return <Icon className="h-7 w-7" strokeWidth={1.5} />;
    }
  }
}

export default function FeatureSection() {
  return (
    <section className="w-full bg-white px-4 py-16 md:px-16">
      <div className="mx-auto max-w-6xl">
        <div className="mb-12 text-center">
          <h2 className="welcome-display text-2xl uppercase text-gray-900 sm:text-3xl">
            How Ideologi Works
          </h2>
          <div className="mx-auto mt-3 h-px w-16 bg-black" />
        </div>

        <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
          {FEATURES.map((feature) => (
            <div
              key={feature.title}
              className="group relative flex flex-col rounded-2xl border border-gray-200 bg-white p-8 transition-all duration-300 hover:border-black hover:shadow-lg"
            >
              <div
                className="mb-6 flex h-14 w-14 items-center justify-center rounded-xl text-white transition-transform duration-300 group-hover:scale-110"
                style={{ backgroundColor: feature.chipColor }}
              >
                <FeatureChipIcon icon={feature.icon} />
              </div>

              <h3 className="welcome-display mb-4 text-lg tracking-tight text-gray-900">
                {feature.title}
              </h3>

              <div className="space-y-3">
                {feature.paragraphs.map((paragraph, index) => (
                  <p key={index} className="text-sm leading-relaxed text-gray-600">
                    {paragraph}
                  </p>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
