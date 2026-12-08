"use client";

import React, { useState } from "react";
import Image from "next/image";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Copy } from "lucide-react";

interface ShareModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  shareUrl: string;
  title?: string;
}

const ShareModal: React.FC<ShareModalProps> = ({
  open,
  onOpenChange,
  shareUrl,
  title = "Share this article"
}) => {
  const [copied, setCopied] = useState(false);
  const timeoutRef = React.useRef<NodeJS.Timeout | null>(null);

  const socialPlatforms = [
    {
      name: "BlueSky",
      icon: "/assets/bluesky.svg",
      shareUrl: `https://bsky.app/intent/compose?text=Check out this hyperlogue: ${shareUrl}`
    },
    {
      name: "Instagram",
      icon: "/assets/instagram.svg",
      shareUrl: `https://www.instagram.com/?url=${shareUrl}`
    },
    {
      name: "LinkedIn",
      icon: "/assets/linkedin.svg",
      shareUrl: `https://www.linkedin.com/sharing/share-offsite/?url=${shareUrl}`
    },
    {
      name: "Telegram",
      icon: "/assets/telegram.svg",
      shareUrl: `https://t.me/share/url?url=${shareUrl}&text=Check out this hyperlogue`
    },
    {
      name: "Discord",
      icon: "/assets/discord.svg",
      shareUrl: `https://discord.com/channels/@me?text=Check out this hyperlogue: ${shareUrl}`
    },
    {
      name: "Farcaster",
      icon: "/assets/farcaster.svg",
      shareUrl: `https://warpcast.com/~/compose?text=Check out this hyperlogue: ${shareUrl}`
    },
  ];

  const handleShare = (shareUrl: string) => {
    window.open(shareUrl, "_blank");
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      
      // Clear any existing timeout
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      
      // Set new timeout and store reference
      timeoutRef.current = setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy URL:", err);
    }
  };

  // Cleanup timeout on unmount
  React.useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold">{title}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <p className="text-sm text-gray-600">
            If you like this article share it to your socials!
          </p>

          <div className="flex flex-row overflow-x-auto gap-4 py-2">
            {socialPlatforms.map((platform) => (
              <div
                key={platform.name}
                className="flex flex-col items-center cursor-pointer"
                onClick={() => handleShare(platform.shareUrl)}
              >
                <div className="bg-gray-900 rounded-full w-12 h-12 flex items-center justify-center mb-2">
                  <div className="flex items-center justify-middle w-12 h-12">
                    <Image
                      src={platform.icon}
                      alt={platform.name}
                      width={45}
                      height={45}
                      className="h-12 w-12 object-contain"
                    />
                  </div>
                </div>
                <span className="text-xs">{platform.name}</span>
              </div>
            ))}
          </div>

          <div className="flex items-center space-x-2 mt-6">
            <div className="relative flex-grow">
              <input
                value={shareUrl}
                readOnly
                className="w-full py-2 px-3 border border-gray-300 rounded text-gray-600 pr-10"
              />
              <Button
                size="sm"
                variant="ghost"
                className="absolute right-0 top-0 h-full"
                onClick={handleCopy}
              >
                <Copy className="h-4 w-4" />
              </Button>
            </div>
          </div>
          {copied && (
            <p className="text-sm text-green-600 text-center">URL copied to clipboard!</p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ShareModal;
