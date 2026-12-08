import ProfileEditNav from "@/app/ui/profile/ProfileEditNav";
import AlertsTable, { Alert } from "@/components/alerts/AlertsTable";
import { getNotifications } from "@/app/lib/data";
import { fetchUser } from "@/app/lib/data";


export const dynamic = "force-dynamic";

export default async function AlertsPage() {
  const user = await fetchUser();
  if (!user) {
    return null;
  }

  const notifications = await getNotifications(user.privyId);

  // Transform notifications into alerts format
  const alerts: Alert[] = notifications.map(notification => ({
    id: notification.id,
    icon: 'bell',
    title: notification.title || 'Notification', // Use notification title or fallback to generic
    message: notification.message,
    type: notification.type,
    createdAt: notification.createdAt,
    // Remove server-side date/time processing to let client handle timezone conversion
    // date: new Date(notification.createdAt).toLocaleDateString(),
    // time: new Date(notification.createdAt).toLocaleTimeString(),
    read: notification.read ?? false, // Use false as default if read is null
    href: notification.href // Include href for navigation when row is clicked
  }));

  // Split alerts into two categories - (Alerts) and (FYI)
  const fyiNotifications = alerts.filter(alert => alert.type === "fyi" || alert.type === "");
  const alertNotifications = alerts.filter(alert => alert.type === "alert");

  // Check if both categories are empty
  const hasNoAlerts = alertNotifications.length === 0 && fyiNotifications.length === 0;

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-gray-200 bg-white">
        <ProfileEditNav />

      </header>
      <main className="flex flex-col items-start justify-start w-full py-2 gap-16">
        {/* <h2 className="text-2xl font-semibold mb-4">Alerts</h2> */}
        {hasNoAlerts ? (
          // Show single unified empty state when both categories are empty
          <div className="w-full">
            <div className="rounded-xl bg-card text-card-foreground p-8">
              <div className="flex flex-col items-center justify-center text-center space-y-4">
                <div className="bg-muted/50 p-3 rounded-full">
                  <svg className="h-8 w-8 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-5 5c-2.2 0-4-1.8-4-4v-9c0-2.2 1.8-4 4-4h5l-5-5" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4" />
                  </svg>
                </div>
                <h3 className="text-lg font-semibold">No Alerts</h3>
                <p className="text-sm text-muted-foreground">
                  You don't have any alerts or notifications at the moment. New alerts will appear here when they arrive.
                </p>
              </div>
            </div>
          </div>
        ) : (
          // Show individual tables when there are alerts
          <>
            <AlertsTable alerts={alertNotifications} title="Alerts" showHide={true} showDismiss={true} />
            <AlertsTable alerts={fyiNotifications} title="FYI" showHide={false} showDismiss={true} />
          </>
        )}
      </main>
    </div>
  );
}
