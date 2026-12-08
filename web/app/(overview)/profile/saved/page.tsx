import ProfileEditNav from "@/app/ui/profile/ProfileEditNav";
import SavedItemsTable from "@/app/ui/profile/savedItemsTable";
import { getAllUserBookmarks } from "@/app/lib/query/bookmarks";
import { getCurrentUserProfile } from "@/app/lib/query/user";
import { HyperloguePageStage } from "@/app/lib/constants";
import { getTokens } from "@/app/lib/query/token";



export const dynamic = "force-dynamic";

export default async function SavedItemsPage() {
  // Get the current user profile
  const [user, tokens] = await Promise.all([
    getCurrentUserProfile(),
    getTokens(),
  ]);

  // Fetch user's bookmarked items (hyperlogues and insights)
  const allBookmarks = user ? await getAllUserBookmarks() : [];
  // Convert the data to JSON string to pass to SavedItemsTable
  const serializedData = JSON.stringify(allBookmarks);

  return (
    <div className="min-h-screen bg-white">
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-gray-200 bg-white">
        <ProfileEditNav />

      </header>
      <main className="max-w-7xl py-6 pr-4">
        <h2 className="text-2xl font-semibold mb-6 pl-16">Saved Items</h2>

        {allBookmarks.length > 0 ? (
          <SavedItemsTable
            data={serializedData}
            tokens={tokens}
            currentPage={1}
          />
        ) : (
          <div className="bg-white p-6 text-center rounded-lg border border-gray-200 ml-16">
            <p className="text-gray-600">You haven't saved any items yet.</p>
            <p className="mt-2 text-sm text-gray-500">
              Bookmark hyperlogues and insights you're interested in to keep track of them here.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
