// import { useState } from "react";
// import { Button } from "@/components/ui/button";
// import { Input } from "@/components/ui/input";
// import {
//   Dialog,
//   DialogContent,
//   DialogHeader,
//   DialogTitle,
// } from "@/components/ui/dialog";
// import {
//   Share2,
//   Copy,
//   Twitter,
//   Instagram,
//   Linkedin,
//   Send,
//   MessageCircle,
// } from "lucide-react";

// const socialPlatforms = [
//   { name: "Twitter", icon: Twitter },
//   { name: "Instagram", icon: Instagram },
//   { name: "LinkedIn", icon: Linkedin },
//   { name: "Telegram", icon: Send },
//   { name: "Discord", icon: MessageCircle },
//   { name: "Farcaster", icon: Share2 }, // Using Share2 as a placeholder for Farcaster
// ];

// export function ShareButton({ url }: { url: string }) {
//   const [isOpen, setIsOpen] = useState(false);

//   const handleShare = (platform: string) => {
//     // Implement sharing logic for each platform
//     console.log(`Sharing to ${platform}`);
//   };

//   const copyToClipboard = () => {
//     navigator.clipboard.writeText(url);
//     // You might want to show a toast notification here
//   };

//   return (
//     <>
//       <Button
//         variant="outline"
//         size="icon"
//         className="rounded-full"
//         onClick={() => setIsOpen(true)}
//       >
//         <Share2 className="h-4 w-4" />
//       </Button>

//       <Dialog open={isOpen} onOpenChange={setIsOpen}>
//         <DialogContent className="sm:max-w-md">
//           <DialogHeader>
//             <DialogTitle>Share this article</DialogTitle>
//           </DialogHeader>
//           <p className="text-sm text-muted-foreground">
//             If you like this article share it to your socials!
//           </p>
//           <div className="flex justify-center space-x-2 my-4">
//             {socialPlatforms.map((platform) => (
//               <Button
//                 key={platform.name}
//                 variant="outline"
//                 size="icon"
//                 className="rounded-full"
//                 onClick={() => handleShare(platform.name)}
//               >
//                 <platform.icon className="h-4 w-4" />
//               </Button>
//             ))}
//           </div>
//           <div className="flex items-center space-x-2">
//             <Input value={url} readOnly className="flex-1" />
//             <Button size="icon" className="shrink-0" onClick={copyToClipboard}>
//               <Copy className="h-4 w-4" />
//             </Button>
//           </div>
//         </DialogContent>
//       </Dialog>
//     </>
//   );
// }

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Share2,
  Copy,
  X,
  Instagram,
  Linkedin,
  Send,
  MessageCircle,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

interface ShareButtonProps {
  url: string;
}

const socialPlatforms = [
  { name: "Twitter", icon: X },
  { name: "Instagram", icon: Instagram },
  { name: "LinkedIn", icon: Linkedin },
  { name: "Telegram", icon: Send },
  { name: "Discord", icon: MessageCircle },
  { name: "Farcaster", icon: Share2 },
];

export function ShareButton({ url }: ShareButtonProps) {
  const [copied, setCopied] = useState(false);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);

      // Clear any existing timeout
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }

      // Set new timeout and store reference
      timeoutRef.current = setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy:", err);
    }
  };

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          className="rounded-full border-black"
        >
          <Share2 className="h-4 w-4" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-120">
        <div className="space-y-4">
          <div>
            <h3 className="text-lg font-semibold">Share this article</h3>
            <p className="text-sm text-muted-foreground">
              If you like this article share it to your socials!
            </p>
          </div>

          <div className="flex flex-wrap gap-4">
            {socialPlatforms.map((platform) => (
              <div key={platform.name} className="flex flex-col items-center">
                <Button
                  variant="outline"
                  size="icon"
                  className="h-12 w-12 rounded-full bg-black hover:bg-black/90"
                  onClick={() => console.log(`Share to ${platform.name}`)}
                >
                  <platform.icon className="h-5 w-5 text-white" />
                </Button>
                <span className="text-sm text-muted-foreground mt-2">
                  {platform.name}
                </span>
              </div>
            ))}
          </div>

          <div className="flex items-center space-x-2">
            <Input value={url} readOnly className="text-muted-foreground" />
            <Button
              size="icon"
              variant="ghost"
              onClick={handleCopy}
              className="shrink-0"
            >
              <Copy className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
