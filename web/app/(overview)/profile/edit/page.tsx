import { fetchUser } from "@/app/lib/query/user";
import { validateAdminAccess } from "@/app/lib/server/utils";

import Form from "@/app/ui/profile/edit-form";
import ProfileEditNav from "@/app/ui/profile/ProfileEditNav";
import { Button } from "@/components/ui/button";


export const dynamic = "force-dynamic";

export default async function page(
  props: {
    searchParams: Promise<{ id: string }>;
  }
) {
  const searchParams = await props.searchParams;
  const user = await fetchUser(searchParams.id);

  if (!user) {
    throw new Error("Failed to fetch user profile");
  }

  // Check if user is admin using contract-based roles
  const { isAuthorized: isAdmin } = await validateAdminAccess();

  return (
    <div className="pb-6">
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-gray-200 bg-white">
        <ProfileEditNav />
        <Button
          type="submit"
          form="profile-form"
          className="mx-4 flex-shrink-0 bg-primary hover:bg-primary/90"
        >
          <span className="hidden sm:inline">Save Changes</span>
          <span className="sm:hidden">Save</span>
        </Button>
      </header>
      <Form user={user} userId={searchParams.id} isAdmin={isAdmin} />
    </div>
  );
}
