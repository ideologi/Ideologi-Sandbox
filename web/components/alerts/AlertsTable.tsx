'use client';

import { Button } from "@/components/ui/button";
import { formatDate } from "@/app/lib/utils";
import { BellIcon } from "lucide-react";
import clsx from "clsx";
import { deleteNotification, markNotificationAsRead } from "@/app/lib/data";
import { useState } from "react";
import { toast } from "@/components/ui/use-toast";
import { useRouter } from "next/navigation";

// Export the Alert interface so it can be imported elsewhere
export interface Alert {
  id: string;
  icon?: string;
  title?: string;
  message: string;
  createdAt: string;
  read?: boolean;
  type?: string | null; // Added type property to match notifications schema
  date?: string; // Support both new and old format
  time?: string; // Support both new and old format
  href?: string | null; // URL to navigate to when clicked
}

export default function AlertsTable({
  alerts = [],
  title = "Alerts",
  showHide = true,
  showDismiss = true,
  onDismiss,
}: {
  alerts: Alert[];
  title: string;
  showHide: boolean;
  showDismiss: boolean;
  onDismiss?: (id: string) => void;
}) {
  const router = useRouter();
  const [dismissingAlerts, setDismissingAlerts] = useState<{ [key: string]: boolean }>({});
  const [hiddenAlerts, setHiddenAlerts] = useState<{ [key: string]: boolean }>({});
  const [dismissedAlerts, setDismissedAlerts] = useState<{ [key: string]: boolean }>({});

  const handleDismiss = async (alertId: string) => {
    try {
      setDismissingAlerts((prev) => ({ ...prev, [alertId]: true }));

      // If custom onDismiss handler is provided, use that
      if (onDismiss) {
        onDismiss(alertId);
      } else {
        // Otherwise use the built-in delete notification function
        await deleteNotification(alertId);
        toast({
          title: "Alert dismissed",
          description: "The alert has been removed from your notifications.",
        });
      }
      
      // Immediately remove the alert from the UI by marking it as dismissed
      setDismissedAlerts((prev) => ({ ...prev, [alertId]: true }));
    } catch (error) {
      console.error("Failed to dismiss alert:", error);
      toast({
        title: "Error",
        description: "Failed to dismiss the alert. Please try again.",
        variant: "destructive",
      });
    } finally {
      setDismissingAlerts((prev) => ({ ...prev, [alertId]: false }));
    }
  };

  const handleMarkAsRead = async (alertId: string) => {
    try {
      // Immediately hide the alert in the UI
      setHiddenAlerts((prev) => ({ ...prev, [alertId]: true }));
      
      await markNotificationAsRead(alertId);
      toast({
        title: "Alert hidden",
        description: "The alert has been marked as read.",
      });
    } catch (error) {
      console.error("Failed to mark alert as read:", error);
      // Revert the UI change if the API call failed
      setHiddenAlerts((prev) => ({ ...prev, [alertId]: false }));
      toast({
        title: "Error",
        description: "Failed to hide the alert. Please try again.",
        variant: "destructive",
      });
    }
  };

  if (alerts.length === 0) {
    return (
      <div className="w-full">
        <div className="rounded-xl bg-card text-card-foreground p-8">
          <div className="flex flex-col items-center justify-center text-center space-y-4">
            <div className="bg-muted/50 p-3 rounded-full">
              <BellIcon className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-semibold">No Alerts</h3>
            <p className="text-sm text-muted-foreground">
              You don't have any alerts at the moment. New alerts will appear here when they arrive.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full">
      <div className="overflow-x-auto">
        <div className="inline-block min-w-full align-middle">
          <div className="rounded-xl bg-card text-card-foreground">
            <table className="min-w-full divide-y divide-gray-200">
              <thead>
                <tr className="border-b data-[state=selected]:bg-muted">
                  <th scope="col" className="w-12 px-4 py-5 text-left"></th>
                  <th
                    scope="col"
                    className="px-4 py-5 min-w-[200px] max-w-[848px] text-left text-sm font-semibold tracking-wider text-muted-foreground"
                  >
                    {title}
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-5 text-left text-sm font-semibold tracking-wider text-muted-foreground"
                  >
                    Date
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-5 text-left text-sm font-semibold tracking-wider text-muted-foreground"
                  >
                    Time
                  </th>
                  {showHide && <th scope="col" className="px-4 py-5 w-36"></th>}
                  {showDismiss && <th scope="col" className="px-4 py-5 w-64"></th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {/* Show visible alerts first (not hidden locally AND not already read/hidden in DB) */}
                {alerts.filter(alert => !hiddenAlerts[alert.id] && !dismissedAlerts[alert.id] && !alert.read).map((alert) => {
                  // Use existing date and time if available, otherwise try to parse from createdAt
                  let date = alert.date;
                  let time = alert.time;

                  // Try to parse the date if we have createdAt and need to generate date/time
                  if (alert.createdAt && (!date || !time)) {
                    try {
                      // First try ISO format parsing
                      const dateObj = new Date(alert.createdAt);

                      // Check if date is valid
                      if (!isNaN(dateObj.getTime())) {
                        date = dateObj.toLocaleDateString();
                        time = dateObj.toLocaleTimeString();
                      } else {
                        // Fallback to displaying createdAt as is or a default
                        date = alert.createdAt;
                        time = "";
                      }
                    } catch (error) {
                      console.error("Error parsing date:", error);
                      date = "Unknown";
                      time = "";
                    }
                  }

                  return (
                    <tr
                      key={alert.id}
                      className={clsx(
                        "border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted cursor-pointer",
                        { "opacity-75": alert.read }
                      )}
                      onClick={() => {
                        // Navigate to href if available
                        if (alert.href) {
                          router.push(alert.href);
                        }
                      }}
                    >
                      <td className="whitespace-nowrap pl-6 pr-2 py-5 border-b">
                        <BellIcon className="h-5 w-5 text-muted-foreground" />
                      </td>
                      <td className="p-4 border-b border-gray-200 max-w-[848px]">
                        <div className="max-w-full flex flex-col space-y-2">
                          {alert.title && (
                            <div className="text-sm font-bold">{alert.title}</div>
                          )}
                          {alert.message && (
                            <div className="text-sm text-gray-500">{alert.message}</div>
                          )}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-5 border-b">
                        <p className="text-sm text-muted-foreground">{date}</p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-5 border-b">
                        <p className="text-sm text-muted-foreground">{time}</p>
                      </td>
                      {showHide && <td className="whitespace-nowrap px-4 py-5 border-b">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="w-full inline-flex"
                          onClick={(e) => {
                            e.stopPropagation(); // Prevent event bubbling to row click
                            handleMarkAsRead(alert.id);
                          }}
                          disabled={alert.read}
                        >
                          {alert.read ? "Hidden" : "Hide"}
                        </Button>
                      </td>}
                      {showDismiss && <td className="whitespace-nowrap px-4 py-5 border-b">
                        <Button
                          variant="outline"
                          className={`w-full ${showHide ? "border-2 border-black" : ""}`}
                          textBold
                          onClick={(e) => {
                            e.stopPropagation(); // Prevent event bubbling to row click
                            handleDismiss(alert.id);
                          }}
                          disabled={dismissingAlerts[alert.id]}
                        >
                          {dismissingAlerts[alert.id] ? "Dismissing..." : "Dismiss"}
                        </Button>
                      </td>}
                    </tr>
                  );
                })}
                
                {/* Show hidden alerts at the bottom with different styling (hidden locally OR already read/hidden in DB) */}
                {alerts.filter(alert => (hiddenAlerts[alert.id] || alert.read) && !dismissedAlerts[alert.id]).map((alert) => {
                  // Use existing date and time if available, otherwise try to parse from createdAt
                  let date = alert.date;
                  let time = alert.time;

                  // Try to parse the date if we have createdAt and need to generate date/time
                  if (alert.createdAt && (!date || !time)) {
                    try {
                      // First try ISO format parsing
                      const dateObj = new Date(alert.createdAt);

                      // Check if date is valid
                      if (!isNaN(dateObj.getTime())) {
                        date = dateObj.toLocaleDateString();
                        time = dateObj.toLocaleTimeString();
                      } else {
                        // Fallback to displaying createdAt as is or a default
                        date = alert.createdAt;
                        time = "";
                      }
                    } catch (error) {
                      console.error("Error parsing date:", error);
                      date = "Unknown";
                      time = "";
                    }
                  }

                  return (
                    <tr
                      key={alert.id}
                      className={clsx(
                        "border-b transition-colors hover:bg-muted/30 data-[state=selected]:bg-muted cursor-pointer",
                        // Hidden alerts styling - make them greyed out
                        "opacity-60 bg-muted/20"
                      )}
                      onClick={() => {
                        // Navigate to href if available
                        if (alert.href) {
                          router.push(alert.href);
                        }
                      }}
                    >
                      <td className="whitespace-nowrap pl-6 pr-2 py-5 border-b">
                        <BellIcon className="h-5 w-5 text-muted-foreground/60" />
                      </td>
                      <td className="p-4 border-b border-gray-200 max-w-[848px]">
                        <div className="max-w-full flex flex-col space-y-2">
                          {alert.title && (
                            <div className="text-sm font-bold text-muted-foreground/70 flex items-center gap-2">
                              {alert.title}
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-muted text-muted-foreground">
                                Hidden
                              </span>
                            </div>
                          )}
                          {alert.message && (
                            <div className="text-sm text-muted-foreground/60">{alert.message}</div>
                          )}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-5 border-b">
                        <p className="text-sm text-muted-foreground/60">{date}</p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-5 border-b">
                        <p className="text-sm text-muted-foreground/60">{time}</p>
                      </td>
                      {showHide && <td className="whitespace-nowrap px-4 py-5 border-b">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="w-full inline-flex text-muted-foreground/60 hover:text-muted-foreground"
                          onClick={(e) => {
                            e.stopPropagation(); // Prevent event bubbling to row click
                            // Allow unhiding by clicking the hidden alert
                            setHiddenAlerts(prev => ({ ...prev, [alert.id]: false }));
                            toast({
                              title: "Alert restored",
                              description: "The alert has been restored to the main list.",
                            });
                          }}
                        >
                          Show
                        </Button>
                      </td>}
                      {showDismiss && <td className="whitespace-nowrap px-4 py-5 border-b">
                        <Button
                          variant="outline"
                          className={`w-full ${showHide ? "border-2 border-muted-foreground/30" : ""} text-muted-foreground/60 border-muted-foreground/30 hover:text-muted-foreground hover:border-muted-foreground`}
                          onClick={(e) => {
                            e.stopPropagation(); // Prevent event bubbling to row click
                            handleDismiss(alert.id);
                          }}
                          disabled={dismissingAlerts[alert.id]}
                        >
                          {dismissingAlerts[alert.id] ? "Dismissing..." : "Dismiss"}
                        </Button>
                      </td>}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
