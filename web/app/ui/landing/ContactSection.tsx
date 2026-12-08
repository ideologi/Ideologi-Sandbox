import { figtree } from "@/app/ui/fonts";
import { DISCORD_INVITE_URL } from "./contactPanel";

function DiscordIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.419 0 1.334-.956 2.419-2.157 2.419zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.419 0 1.334-.947 2.419-2.157 2.419z" />
    </svg>
  );
}

export default function ContactSection() {
  return (
    <section className="w-full bg-black px-4 py-20 text-white md:px-16 md:py-28">
      <div className="mx-auto max-w-4xl text-center">
        <h2 className="welcome-display text-3xl uppercase text-white sm:text-4xl md:text-5xl">
          Make Contact
        </h2>
        <div className="mx-auto mt-4 h-px w-24 bg-white/30" />
        <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-white sm:text-lg">
          Have questions or want to get involved? Join the Ideologi community on
          Discord and connect with the team and other members.
        </p>
        <div className="mt-10">
          <a
            href={DISCORD_INVITE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={`${figtree.className} inline-flex items-center gap-3 rounded-full px-8 py-4 text-sm font-bold text-white transition-transform duration-300 hover:scale-105`}
            style={{ backgroundColor: "#9478a1" }}
          >
            <DiscordIcon className="h-5 w-5" />
            Join Ideologi on Discord
          </a>
        </div>
      </div>
    </section>
  );
}
