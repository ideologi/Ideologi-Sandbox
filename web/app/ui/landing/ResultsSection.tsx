import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { figtree } from "@/app/ui/fonts";

export default function ResultsSection() {
  return (
    <section className="w-full bg-gray-50 px-4 py-20 md:px-16 md:py-28">
      <div className="mx-auto max-w-6xl">
        <div className="text-center md:text-left">
          <h2 className="welcome-display text-2xl uppercase text-gray-900 sm:text-3xl md:text-4xl">
            When do I get to see my score?
          </h2>
          <div className="mx-auto mt-3 h-px w-16 bg-black md:mx-0" />
          <div className="mx-auto mt-6 max-w-2xl space-y-4 text-base leading-relaxed text-gray-600 sm:text-lg md:mx-0">
            <p>
              Once your hyperlogue is complete, all of their comparative scores,
              as well as any anonymous feedback collected during the evaluation
              phase, are posted on the platform for everyone to see.
            </p>
            <p>
              In future versions of the platform, organizations will be able to
              create hyperlogues and their results that will only be viewable by
              their community.
            </p>
          </div>
          <div className="mt-8">
            <Button
              asChild
              variant="default"
              className={`${figtree.className} border-none px-6 text-sm font-bold text-white hover:opacity-90`}
              style={{ backgroundColor: "#9478a1" }}
            >
              <Link href="/hyperlogues/posted">
                Browse Insights
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
