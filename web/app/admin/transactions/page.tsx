import { Suspense } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { db } from "@/db";
import { transactions, users } from "@/db/schema";
import { asc, desc, eq, ilike, or } from "drizzle-orm";
import { validateAdminAccess } from "@/app/lib/server/utils";
import { canAccessPage } from "@/app/lib/admin-roles";
import { redirect } from "next/navigation";
import { TransactionClient } from "./transaction-client";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { TransactionFilters } from "./transaction-filters";
import { decrypt, decryptTransactionHash } from "@/app/lib/utils/encryption";

export const dynamic = 'force-dynamic';

async function getTransactions(searchParams: {
  search?: string;
  status?: string;
  type?: string;
  sortBy?: string;
  sortOrder?: string;
}) {
  let query = db
    .select({
      id: transactions.id,
      amount: transactions.amount,
      status: transactions.status,
      type: transactions.type,
      createdAt: transactions.createdAt,
      userId: transactions.userId,
      txHash: transactions.txHash,
      user: {
        firstName: users.firstName,
        lastName: users.lastName,
        email: users.email,
        username: users.username,
      },
    })
    .from(transactions)
    .leftJoin(users, eq(transactions.userId, users.privyId))
    .$dynamic();

  // Apply search filter
  if (searchParams.search) {
    query = query.where(
      or(
        ilike(transactions.id, `%${searchParams.search}%`),
        ilike(transactions.userId, `%${searchParams.search}%`),
        ilike(users.firstName || '', `%${searchParams.search}%`),
        ilike(users.lastName || '', `%${searchParams.search}%`),
        ilike(users.email || '', `%${searchParams.search}%`)
      )
    );
  }

  // Apply status filter
  if (searchParams.status && searchParams.status !== 'all') {
    query = query.where(eq(transactions.status, searchParams.status));
  }

  // Apply type filter
  if (searchParams.type && searchParams.type !== 'all') {
    query = query.where(eq(transactions.type, searchParams.type));
  }

  // Apply sorting
  const sortField = searchParams.sortBy || 'createdAt';
  const sortOrder = searchParams.sortOrder === 'asc' ? asc : desc;

  switch (sortField) {
    case 'amount':
      query = query.orderBy(sortOrder(transactions.amount));
      break;
    case 'status':
      query = query.orderBy(sortOrder(transactions.status));
      break;
    default:
      query = query.orderBy(sortOrder(transactions.createdAt));
  }

  const results = await query.limit(50);
  
  // Decrypt user emails and transaction hashes
  return results.map(tx => ({
    ...tx,
    txHash: tx.txHash ? decryptTransactionHash(tx.txHash) : null,
    user: tx.user ? {
      ...tx.user,
      email: tx.user.email ? decrypt(tx.user.email) : null,
    } : null,
  }));
}

export default async function TransactionsPage(
  props: {
    searchParams: Promise<{ search?: string; status?: string; type?: string; sortBy?: string; sortOrder?: string }>;
  }
) {
  const searchParams = await props.searchParams;

  const { isAuthorized, dbRole } = await validateAdminAccess();
  if (!isAuthorized || !dbRole || !canAccessPage(dbRole, "/admin/transactions")) {
    redirect("/");
  }

  const transactionsData = await getTransactions(searchParams);

  return (
    <div className="container mx-auto py-10">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Transaction History</h1>
        <Link href="/admin">
          <Button variant="outline">Back to Dashboard</Button>
        </Link>
      </div>

      <Card className="bg-white shadow-sm border-0">
        <CardHeader className="pb-2">
          <CardTitle className="text-xl font-semibold text-primary">All Transactions</CardTitle>
          <p className="text-sm text-muted-foreground">
            Showing the 50 most recent transactions in the system
          </p>
        </CardHeader>
        <CardContent>
          <TransactionFilters />
          <Suspense fallback={<div className="flex items-center justify-center h-24">
            <span className="text-muted-foreground">Loading transactions...</span>
          </div>}>
            <TransactionClient transactions={transactionsData} />
          </Suspense>
        </CardContent>
      </Card>
    </div>
  );
}
