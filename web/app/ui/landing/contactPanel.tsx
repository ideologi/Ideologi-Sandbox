import Image from "next/image";

import { Button } from "@/components/ui/button";
import { figtree } from "@/app/ui/fonts";

export const DISCORD_INVITE_URL = "https://discord.gg/5awMaTQndT";

const ContactPanel = () => {
    return (
        <div className="max-w-xl">
            <Image
                src="/assets/discord-blurple.svg"
                alt=""
                width={56}
                height={43}
                className="mb-4"
            />
            <h2 className="mb-3 text-lg font-bold text-gray-900">
                Come find us on Discord!
            </h2>
            <p className="mb-6 text-black">
                This is where our core team can answer your questions, share what
                we’re building, and are eager to get your feedback. Come say hello.
            </p>
            <Button
                asChild
                variant="default"
                className={`${figtree.className} bg-black px-6 py-2 text-sm hover:bg-gray-800`}
            >
                <a
                    href={DISCORD_INVITE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                >
                    Discord
                </a>
            </Button>
        </div>
    );
};

export default ContactPanel;
