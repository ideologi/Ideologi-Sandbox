import { validateAdminAccess } from "@/app/lib/server/utils";
import { canAccessPage } from "@/app/lib/admin-roles";
import { redirect } from "next/navigation";

export const dynamic = 'force-dynamic';

export default async function UsersLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { isAuthorized, dbRole } = await validateAdminAccess();
  if (!isAuthorized || !dbRole || !canAccessPage(dbRole, "/admin/users")) {
    redirect("/");
  }

  return <>{children}</>;
}
