import ProfileEditNav from "@/app/ui/profile/ProfileEditNav";
import { fetchUser, fetchUserTransactions } from "@/app/lib/data";
import TransactionsTable from "@/components/transactions/TransactionsTable";
import type { Transaction } from "@/components/transactions/TransactionsTable";
import { getTokens } from "@/app/lib/query/token";


export const dynamic = "force-dynamic";

export default async function TransactionsPage() {
  const [user, tokens] = await Promise.all([
    fetchUser(),
    getTokens(),
  ]);
  const transactions = user ? (await fetchUserTransactions(user.privyId)) : [];

  // Process transactions to add token information
  const enhancedTransactions = transactions.map(transaction => {
    // For participant contributions, use the participation token (what they contribute)
    // For all other transaction types, use the payout token
    const isParticipantContribution =
      transaction.type === 'participant_contribution' ||
      transaction.type === 'hyperlogue_participation';
    // Crowdfunded entries are paid in the prize currency and have no participation token
    const tokenSymbol = isParticipantContribution
      ? (transaction.hyperlogueData?.participationTokenSymbol || transaction.hyperlogueData?.payoutTokenSymbol || "USDT")
      : (transaction.hyperlogueData?.payoutTokenSymbol || "USDC");
    // Find token details in tokens array if available
    const tokenDetails = tokens.find(token => token.symbol === tokenSymbol || token.id.toLowerCase() === tokenSymbol.toLowerCase());

    return {
      ...transaction,
      tokenSymbol: tokenDetails?.symbol || tokenSymbol,
      tokenDetails: tokenDetails || null,
      tokenAddress: tokenDetails?.address || null,
    };
  }) as Transaction[];

  return (
    <div className="min-h-screen bg-white">
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-gray-200 bg-white">
        <ProfileEditNav />

      </header>
      <main className="py-6 pr-4">
        <h2 className="text-2xl font-semibold mb-2 pl-4 sm:pl-16">Transactions</h2>
        <p className="text-sm text-muted-foreground mb-6 pl-4 sm:pl-16">
          Gas fees are paid to the network, not Ideologi, and can be viewed on a block explorer.
        </p>
        <TransactionsTable transactions={enhancedTransactions} title="Transaction History" tokens={tokens} />
      </main>
    </div>
  );
}
