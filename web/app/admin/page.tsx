export const dynamic = 'force-dynamic';

import { Suspense } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { db } from "@/db";
import { users, hyperlogues, submissions, transactions, supportTickets, hyperlogueFlags } from "@/db/schema";
import { FlagStatus } from "@/app/lib/types/moderation";
import { count, eq, desc, and, or, ilike, asc } from "drizzle-orm";
import { validateAdminAccess } from "@/app/lib/server/utils";
import { canAccessPage, type DbRole } from "@/app/lib/admin-roles";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { formatDate } from "@/app/lib/utils"
import { ArrowRight, Settings, Shield, Users, Activity, AlertTriangle, CreditCard, ShieldAlert, Headphones, Coins } from "lucide-react";
import SupportTicketsTable from "@/app/ui/admin/SupportTicketsTable";
import { SupportTicketFilters } from "@/app/ui/admin/SupportTicketFilters";
import { decrypt } from "@/app/lib/utils/encryption";

async function getSupportTickets(searchParams: {
  search?: string;
  status?: string;
  priority?: string;
  category?: string;
  sortBy?: string;
  sortOrder?: string;
}) {
  let query = db
    .select({
      id: supportTickets.id,
      title: supportTickets.title,
      content: supportTickets.content,
      status: supportTickets.status,
      priority: supportTickets.priority,
      category: supportTickets.category,
      createdAt: supportTickets.createdAt,
      updatedAt: supportTickets.updatedAt,
      userId: supportTickets.userId,
      userDisplayName: users.displayName,
      userEmail: users.email,
    })
    .from(supportTickets)
    .leftJoin(users, eq(supportTickets.userId, users.privyId))
    .$dynamic();

  // Apply search filter
  if (searchParams.search) {
    query = query.where(
      or(
        ilike(supportTickets.title, `%${searchParams.search}%`),
        ilike(supportTickets.content, `%${searchParams.search}%`)
      )
    );
  }

  // Apply status filter
  if (searchParams.status && searchParams.status !== 'all') {
    query = query.where(eq(supportTickets.status, searchParams.status));
  }

  // Apply priority filter
  if (searchParams.priority && searchParams.priority !== 'all') {
    query = query.where(eq(supportTickets.priority, searchParams.priority));
  }

  // Apply category filter
  if (searchParams.category && searchParams.category !== 'all') {
    query = query.where(eq(supportTickets.category, searchParams.category));
  }

  // Apply sorting
  const sortField = searchParams.sortBy || 'createdAt';
  const sortOrderDirection = searchParams.sortOrder === 'asc' ? asc : desc;

  switch (sortField) {
    case 'title':
      query = query.orderBy(sortOrderDirection(supportTickets.title));
      break;
    case 'priority':
      query = query.orderBy(sortOrderDirection(supportTickets.priority));
      break;
    case 'status':
      query = query.orderBy(sortOrderDirection(supportTickets.status));
      break;
    case 'updatedAt':
      query = query.orderBy(sortOrderDirection(supportTickets.updatedAt));
      break;
    default:
      query = query.orderBy(sortOrderDirection(supportTickets.createdAt));
  }

  const results = await query;
  
  // Transform results to match expected structure and decrypt emails
  return results.map(ticket => ({
    id: ticket.id,
    title: ticket.title,
    content: ticket.content,
    status: ticket.status,
    priority: ticket.priority,
    category: ticket.category,
    createdAt: ticket.createdAt,
    updatedAt: ticket.updatedAt,
    userId: ticket.userId,
    user: (ticket.userDisplayName || ticket.userEmail) ? {
      displayName: ticket.userDisplayName,
      email: ticket.userEmail ? decrypt(ticket.userEmail) : null,
    } : undefined,
  }));
}

async function getStats() {
  const [
    totalUsers,
    totalHyperlogues,
    totalSubmissions,
    pendingReports,
    recentReports,
    totalTransactions,
    openSupportTickets,
    recentSupportTickets
  ] = await Promise.all([
    db.select({ value: count() }).from(users),
    db.select({ value: count() }).from(hyperlogues),
    db.select({ value: count() }).from(submissions),
    db.select({ value: count() })
      .from(hyperlogueFlags)
      .where(eq(hyperlogueFlags.status, FlagStatus.PENDING)),
    db.select({
      id: hyperlogueFlags.id,
      reason: hyperlogueFlags.reason,
      createdAt: hyperlogueFlags.createdAt
    })
      .from(hyperlogueFlags)
      .where(eq(hyperlogueFlags.status, FlagStatus.PENDING))
      .orderBy(desc(hyperlogueFlags.createdAt))
      .limit(3),
    db.select({ value: count() }).from(transactions),
    // Get count of open support tickets
    db.select({ value: count() })
      .from(supportTickets)
      .where(eq(supportTickets.status, "open")),
    // Get recent support tickets
    db.query.supportTickets.findMany({
      // where: (tickets, { eq }) => eq(tickets.status, "open"),
      with: {
        user: {
          columns: {
            displayName: true,
            email: true,
          },
        },
      },
      orderBy: (tickets, { desc }) => [desc(tickets.createdAt)],
      limit: 5,
    }).then(tickets => tickets.map(ticket => ({
      ...ticket,
      user: ticket.user ? {
        ...ticket.user,
        email: ticket.user.email ? decrypt(ticket.user.email) : null,
      } : null,
    })))
  ]);

  return {
    users: totalUsers[0].value,
    hyperlogues: totalHyperlogues[0].value,
    submissions: totalSubmissions[0].value,
    pendingReports: pendingReports[0].value,
    recentReports,
    transactions: totalTransactions[0].value,
    pendingModeration: pendingReports[0].value,
    openSupportTickets: openSupportTickets[0].value,
    recentSupportTickets
  };
}

export default async function AdminDashboard(
  props: {
    searchParams: Promise<{ 
      search?: string; 
      status?: string; 
      priority?: string; 
      category?: string; 
      sortBy?: string; 
      sortOrder?: string; 
    }>;
  }
) {
  const { isAuthorized, dbRole } = await validateAdminAccess();
  if (!isAuthorized || !dbRole) {
    redirect("/");
  }

  const searchParams = await props.searchParams;
  const stats = await getStats();

  const can = (path: string) => canAccessPage(dbRole, path);

  // Always show filtered tickets (will show all tickets if no filters applied)
  const filteredSupportTickets = can("/admin/settings") ? await getSupportTickets(searchParams) : [];

  return (
    <div className="container py-6">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Admin Dashboard</h1>
        {can("/admin/settings") && (
          <Link href="/admin/settings">
            <Button variant="outline">
              <Settings className="w-4 h-4 mr-2" />
              Settings
            </Button>
          </Link>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-6">
        {can("/admin/users") && (
          <Link href="/admin/users" className="block h-full">
            <Card className="bg-white hover:bg-gray-50 transition-colors h-full shadow-sm border-0">
              <CardHeader className="pb-4">
                <CardTitle className="flex items-center gap-2 text-lg font-semibold">
                  <div className="bg-gray-100 p-2 rounded-lg">
                    <Users className="w-5 h-5" />
                  </div>
                  Users
                </CardTitle>
                <CardDescription>Total registered users</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{stats.users}</div>
                <div className="flex items-center justify-between mt-4">
                  <span className="text-sm text-muted-foreground">View all users</span>
                  <ArrowRight className="w-4 h-4" />
                </div>
              </CardContent>
            </Card>
          </Link>
        )}

        {can("/admin/hyperlogues") && (
          <Link href="/admin/hyperlogues" className="block h-full">
            <Card className="bg-white hover:bg-gray-50 transition-colors h-full shadow-sm border-0">
              <CardHeader className="pb-4">
                <CardTitle className="flex items-center gap-2 text-lg font-semibold">
                  <div className="bg-gray-100 p-2 rounded-lg">
                    <Activity className="w-5 h-5" />
                  </div>
                  Hyperlogues
                </CardTitle>
                <CardDescription>Total hyperlogues created</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{stats.hyperlogues}</div>
                <div className="flex items-center justify-between mt-4">
                  <span className="text-sm text-muted-foreground">View all hyperlogues</span>
                  <ArrowRight className="w-4 h-4" />
                </div>
              </CardContent>
            </Card>
          </Link>
        )}

        {can("/admin/submissions") && (
          <Link href="/admin/submissions" className="block h-full">
            <Card className="bg-white hover:bg-gray-50 transition-colors h-full shadow-sm border-0">
              <CardHeader className="pb-4">
                <CardTitle className="flex items-center gap-2 text-lg font-semibold">
                  <div className="bg-gray-100 p-2 rounded-lg">
                    <Shield className="w-5 h-5" />
                  </div>
                  Submissions
                </CardTitle>
                <CardDescription>Total submissions made</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{stats.submissions}</div>
                <div className="flex items-center justify-between mt-4">
                  <span className="text-sm text-muted-foreground">View all submissions</span>
                  <ArrowRight className="w-4 h-4" />
                </div>
              </CardContent>
            </Card>
          </Link>
        )}

        {can("/admin/moderation") && (
          <Link href="/admin/moderation" className="block h-full">
            <Card className="bg-white hover:bg-gray-50 transition-colors h-full shadow-sm border-0">
              <CardHeader className="pb-4">
                <CardTitle className="flex items-center gap-2 text-lg font-semibold">
                  <div className="bg-gray-100 p-2 rounded-lg">
                    <ShieldAlert className="w-5 h-5" />
                  </div>
                  Content Moderation
                </CardTitle>
                <CardDescription>Pending content reviews</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{stats.pendingModeration}</div>
                <div className="flex items-center justify-between mt-4">
                  <span className="text-sm text-muted-foreground">View moderation queue</span>
                  <ArrowRight className="w-4 h-4" />
                </div>
              </CardContent>
            </Card>
          </Link>
        )}

        {can("/admin/transactions") && (
          <Link href="/admin/transactions" className="block h-full">
            <Card className="bg-white hover:bg-gray-50 transition-colors h-full shadow-sm border-0">
              <CardHeader className="pb-4">
                <CardTitle className="flex items-center gap-2 text-lg font-semibold">
                  <div className="bg-gray-100 p-2 rounded-lg">
                    <CreditCard className="w-5 h-5" />
                  </div>
                  Transactions
                </CardTitle>
                <CardDescription>Financial activity tracking</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{stats.transactions}</div>
                <div className="flex items-center justify-between mt-4">
                  <span className="text-sm text-muted-foreground">View all transactions</span>
                  <ArrowRight className="w-4 h-4" />
                </div>
              </CardContent>
            </Card>
          </Link>
        )}

        {can("/admin/tokens") && (
          <Link href="/admin/tokens" className="block h-full">
            <Card className="bg-white hover:bg-gray-50 transition-colors h-full shadow-sm border-0">
              <CardHeader className="pb-4">
                <CardTitle className="flex items-center gap-2 text-lg font-semibold">
                  <div className="bg-gray-100 p-2 rounded-lg">
                    <Coins className="w-5 h-5" />
                  </div>
                  Tokens
                </CardTitle>
                <CardDescription>Manage supported tokens</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">
                  <span className="text-lg">Management</span>
                </div>
                <div className="flex items-center justify-between mt-4">
                  <span className="text-sm text-muted-foreground">Configure supported tokens</span>
                  <ArrowRight className="w-4 h-4" />
                </div>
              </CardContent>
            </Card>
          </Link>
        )}

        {can("/admin/settings") && (
          <Link href="#support-tickets" className="block h-full">
            <Card className="bg-white hover:bg-gray-50 transition-colors h-full shadow-sm border-0">
              <CardHeader className="pb-4">
                <CardTitle className="flex items-center gap-2 text-lg font-semibold">
                  <div className="bg-gray-100 p-2 rounded-lg">
                    <Headphones className="w-5 h-5" />
                  </div>
                  Support Tickets
                </CardTitle>
                <CardDescription>Open user support requests</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{stats.openSupportTickets}</div>
                <div className="flex items-center justify-between mt-4">
                  <span className="text-sm text-muted-foreground">Customer assistance</span>
                  <ArrowRight className="w-4 h-4" />
                </div>
              </CardContent>
            </Card>
          </Link>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6">
        {can("/admin/moderation") && (
          <Card className="bg-white shadow-sm border-0">
            <CardHeader className="pb-4">
              <CardTitle className="flex items-center gap-2 text-lg font-semibold">
                <div className="bg-gray-100 p-2 rounded-lg">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                Recent Reports
              </CardTitle>
              <CardDescription>Latest reported issues</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {stats.recentReports.length > 0 ? (
                  stats.recentReports.map((report) => (
                    <div key={report.id} className="flex items-center justify-between border-b pb-3 hover:bg-gray-50 p-2 rounded-md">
                      <div>
                        <p className="font-medium">{report.reason}</p>
                        <p className="text-sm text-muted-foreground">
                          {formatDate(report.createdAt)}
                        </p>
                      </div>
                      <Link href="/admin/moderation">
                        <Button variant="outline" size="sm">
                          Review
                        </Button>
                      </Link>
                    </div>
                  )))
                  : (
                    <div className="flex flex-col items-center justify-center h-32 text-muted-foreground">
                      <AlertTriangle className="w-8 h-8 mb-2 text-gray-300" />
                      <p className="text-base font-medium">No recent reports</p>
                      <p className="text-sm">All clear for now</p>
                    </div>
                  )}
                {stats.pendingReports > 3 && (
                  <div className="text-center pt-2">
                    <Link href="/admin/moderation">
                      <Button variant="link" className="text-sm">
                        View all {stats.pendingReports} pending reports
                      </Button>
                    </Link>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {can("/admin/settings") && (
          <Card className="bg-white shadow-sm border-0">
            <CardHeader className="pb-4">
              <CardTitle className="flex items-center gap-2 text-lg font-semibold">
                <div id="support-tickets" className="bg-gray-100 p-2 rounded-lg">
                  <Headphones className="w-5 h-5" />
                </div>
                Support Tickets
              </CardTitle>
              <CardDescription>
                Manage and respond to user support tickets
              </CardDescription>
            </CardHeader>
            <CardContent className="p-6">
              <SupportTicketFilters />
              <Suspense fallback={<div className="p-4 flex items-center justify-center h-32">
                <div className="flex flex-col items-center">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-600 mb-2"></div>
                  <span className="text-muted-foreground">Loading support tickets...</span>
                </div>
              </div>}>
                <SupportTicketsTable tickets={filteredSupportTickets} />
              </Suspense>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
