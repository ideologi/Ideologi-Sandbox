import "@/app/ui/global.css";
import { figtree } from "@/app/ui/fonts";
import { Metadata } from "next";
import { PrivySekaiProvider } from "./PrivySekaiProvider";
import { NotificationProvider } from "@/app/lib/notifications/NotificationProvider";
import { AuthModalProvider } from "@/app/ui/auth/AuthModalProvider";
import Progress from "./progress";
import { env } from "@/env";

export const metadata: Metadata = {
  title: {
    template: "%s | ideologi",
    default: "ideologi",
  },
  description: "Ideologi: Universal Brainstorming Nexus",
  metadataBase: new URL(env.METADATA_BASE_URL),
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <link rel="stylesheet" href="https://use.typekit.net/ayn3dit.css" />
      </head>
      <body className={`${figtree.className} antialiased`}>
        <PrivySekaiProvider>
          <NotificationProvider>
            <AuthModalProvider>
              <Progress />
              <div className="max-w-[2560px]">
                {children}
              </div>
            </AuthModalProvider>
          </NotificationProvider>
        </PrivySekaiProvider>
      </body>
    </html>
  );
}
