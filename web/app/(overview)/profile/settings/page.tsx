import ProfileEditNav from "@/app/ui/profile/ProfileEditNav";
import { fetchUser } from "@/app/lib/query/user";
import SettingsForm from "@/app/ui/profile/settings-form";
import { Button } from "@/components/ui/button";



export const dynamic = "force-dynamic";

export default async function AccountSettingsPage(
  props: {
    searchParams: Promise<{ id: string }>;
  }
) {
  const searchParams = await props.searchParams;
  const user = await fetchUser(searchParams.id);

  if (!user) {
    throw new Error("Failed to fetch user profile");
  }

  return (
    <div className="pb-6">
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-gray-200 bg-white">
        <ProfileEditNav />
        <Button
          type="submit"
          form="settings-form"
          className="mx-4 flex-shrink-0 bg-primary hover:bg-primary/90"
        >
          <span className="hidden sm:inline">Save Changes</span>
          <span className="sm:hidden">Save</span>
        </Button>
      </header>
      <main className="flex py-6 px-4 sm:pl-6 max-w-7xl justify-left items-start">
        {/* <h2 className="text-2xl font-semibold mb-6">Account Settings</h2> */}
        <SettingsForm user={user} userId={searchParams.id} />
      </main>
    </div>
  );
}
