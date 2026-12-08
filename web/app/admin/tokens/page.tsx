import { Suspense } from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { db } from "@/db";
import { supportedTokens } from "@/db/schema";
import { asc, desc, eq, ilike, or } from "drizzle-orm";
import { validateAdminAccess } from "@/app/lib/server/utils";
import { canAccessPage } from "@/app/lib/admin-roles";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { TokenFilters } from "./token-filters";
import { TokenContainer } from "./token-container";

export const dynamic = 'force-dynamic';

async function getTokens(props: {
  searchParams: {
    search?: string;
    active?: string;
    creationAllowed?: string;
    sortBy?: string;
    sortOrder?: string;
  }
}) {

  const searchParams = await props.searchParams;
  // Create a safe copy of searchParams to avoid direct access
  const search = searchParams.search;
  const active = searchParams.active;
  const creationAllowed = searchParams.creationAllowed;
  const sortByField = searchParams.sortBy || 'name';
  const sortDirection = searchParams.sortOrder === 'asc' ? asc : desc;

  let query = db
    .select({
      id: supportedTokens.id,
      name: supportedTokens.name,
      symbol: supportedTokens.symbol,
      logo: supportedTokens.logo,
      decimals: supportedTokens.decimals,
      address: supportedTokens.address,
      creationAllowed: supportedTokens.creationAllowed,
      active: supportedTokens.active,
      createdAt: supportedTokens.createdAt,
      updatedAt: supportedTokens.updatedAt,
    })
    .from(supportedTokens)
    .$dynamic();

  // Apply search filter
  if (search) {
    query = query.where(
      or(
        ilike(supportedTokens.name, `%${search}%`),
        ilike(supportedTokens.symbol, `%${search}%`),
        ilike(supportedTokens.address, `%${search}%`)
      )
    );
  }

  // Apply active filter
  if (active && active !== 'all') {
    const isActive = active === 'true';
    query = query.where(eq(supportedTokens.active, isActive));
  }

  // Apply creationAllowed filter
  if (creationAllowed && creationAllowed !== 'all') {
    const isCreationAllowed = creationAllowed === 'true';
    query = query.where(eq(supportedTokens.creationAllowed, isCreationAllowed));
  }

  // Apply sorting
  switch (sortByField) {
    case 'name':
      query = query.orderBy(sortDirection(supportedTokens.name));
      break;
    case 'symbol':
      query = query.orderBy(sortDirection(supportedTokens.symbol));
      break;
    case 'createdAt':
      query = query.orderBy(sortDirection(supportedTokens.createdAt));
      break;
    default:
      query = query.orderBy(sortDirection(supportedTokens.name));
  }

  return await query;
}

export default async function TokensPage(
  props: {
    searchParams: Promise<{
      search?: string;
      active?: string;
      creationAllowed?: string;
      sortBy?: string;
      sortOrder?: string
    }>;
  }
) {
  const searchParams = await props.searchParams;

  const { isAuthorized, dbRole } = await validateAdminAccess();
  if (!isAuthorized || !dbRole || !canAccessPage(dbRole, "/admin/tokens")) {
    redirect("/");
  }

  const tokensData = await getTokens({ searchParams });

  return (
    <div className="container mx-auto py-10">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Supported Tokens</h1>
        <div className="flex gap-2">
          <Link href="/admin">
            <Button variant="outline">Back to Dashboard</Button>
          </Link>
        </div>
      </div>

      <Card className="bg-white shadow-sm border-0">
        <CardHeader className="pb-2">
          <TokenFilters />
        </CardHeader>
        <CardContent>
          <Suspense fallback={<div className="flex items-center justify-center h-24">
            <span className="text-muted-foreground">Loading tokens...</span>
          </div>}>
            <TokenContainer initialTokens={tokensData} />
          </Suspense>
        </CardContent>
      </Card>
    </div>
  );
}
