import Breadcrumb from "@/app/ui/hyperlogues/breadcrumbs";
import Image from "next/image";

interface HyperlogueHeaderProps {
  title: string;
  subtitle: string;
  authorImage: string;
  stats: {
    participants: number;
    crowdfund: string;
    completionDate: string;
  };
  showHeader?: boolean;
}

export const HyperlogueHeader = ({
  title = "How should we get to the moon?",
  subtitle = "One small step at a time...",
  authorImage = "/assets/default_profile.svg",
  stats = {
    participants: 244,
    crowdfund: "244 DEO",
    completionDate: "23 Sep 2024",
  },
  showHeader = false,
}: HyperlogueHeaderProps) => {
  return (
    <div className="">
      {showHeader ? (
        <h1 className="text-xl font-bold text-gray-900 mb-4">
          Hyperlogue Insights
        </h1>
      ) : null}

      <div className="flex justify-between items-start">
        <div className="flex gap-2">
          <Image
            src={authorImage}
            alt="Author"
            width={60}
            height={60}
            className="rounded-full"
          />

          <div className="space-y-1">
            <h2 className="text-2xl font-semibold text-gray-900">{title}</h2>
            <p className="text-neutral-600 font-normal	text-base">{subtitle}</p>
          </div>
        </div>


      </div>
    </div>
  );
};
