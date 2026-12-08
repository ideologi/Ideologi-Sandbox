"use client";

import { PrivyProvider as PrivyProvider } from "@privy-io/react-auth";
import { env } from "@/env";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { WagmiProvider } from "@privy-io/wagmi";
import { config, getChain } from "./wagmiConfig";
import { SmartWalletsProvider } from "@privy-io/react-auth/smart-wallets";
import TokenRefreshHandler from "@/components/TokenRefreshHandler";

const chain = getChain();

// Create a singleton QueryClient instance to ensure proper cache management
let queryClientInstance: QueryClient | null = null;

function getQueryClient() {
  if (!queryClientInstance) {
    queryClientInstance = new QueryClient({
      defaultOptions: {
        queries: {
          staleTime: 5 * 60 * 1000, // 5 minutes
          gcTime: 10 * 60 * 1000, // 10 minutes
          retry: (failureCount, error: any) => {
            // Don't retry on 401 or 404 errors
            if (error?.status === 401 || error?.status === 404) return false;
            return failureCount < 3;
          },
        },
      },
    });
  }
  return queryClientInstance;
}

/**
 * Resets the QueryClient singleton instance
 * This should be called on logout to ensure all cached data is cleared
 */
export function resetQueryClient() {
  if (queryClientInstance) {
    queryClientInstance.clear();
    queryClientInstance = null;
  }
}

export function PrivySekaiProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const queryClient = getQueryClient();

  return (
    <PrivyProvider
      appId={env.NEXT_PUBLIC_PRIVY_APP_ID}
      config={{
        // Email-only auth. The UI is our AuthModal (app/ui/auth), which drives
        // Privy's whitelabel email/OTP, the invisible CAPTCHA and the consent
        // record. CAPTCHA and legal URLs are set in the Privy dashboard.
        // createOnLogin only fires for the Privy modal, so the headless path
        // provisions the embedded wallet itself in usePostAuthBootstrap.
        loginMethods: ["email"],
        // Without these, the wallet signs on Privy's own default chain while
        // the rest of the app reads NEXT_PUBLIC_CHAIN_ID. A wallet funded on
        // the chain the UI shows then fails to pay for its own operation.
        defaultChain: chain,
        supportedChains: [chain],
        appearance: {
          theme: "light",
          accentColor: "#000000",
          logo: "/assets/logo.svg",
        },
        embeddedWallets: {
          ethereum: {
            createOnLogin: "all-users",
          },
          showWalletUIs: false,
        },
      }}
    >
      <SmartWalletsProvider>
        <QueryClientProvider client={queryClient}>
          <WagmiProvider config={config}>
            <TokenRefreshHandler />
            {children}
          </WagmiProvider>
        </QueryClientProvider>
      </SmartWalletsProvider>
    </PrivyProvider>
  );
}
