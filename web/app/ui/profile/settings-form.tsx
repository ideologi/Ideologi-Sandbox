"use client";

import { useState, useRef } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2 } from "lucide-react";
import { DBUser } from "@/app/types/user";
import { updateUserProfileAction } from "@/app/lib/actions/user";
import { useToast } from "@/components/ui/use-toast";
import Timezone from "@/components/Timezone";
import { useUnsavedChangesWarning } from "@/app/hooks/useUnsavedChangesWarning";

function SubmitButton() {
  const { pending } = useFormStatus();

  return (
    <Button type="submit" disabled={pending}>
      {pending ? <Loader2 className="animate-spin" /> : "Save Changes"}
    </Button>
  );
}

interface SettingsFormProps {
  user: DBUser;
  userId?: string;
}

export default function SettingsForm({ user, userId }: SettingsFormProps) {
  const { toast } = useToast();
  const [isDeactivating, setIsDeactivating] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  // Track form changes to detect unsaved changes
  const handleFormChange = () => {
    if (!hasUnsavedChanges) {
      setHasUnsavedChanges(true);
    }
  };

  // Use the reusable hook for unsaved changes warning
  const { allowNavigation } = useUnsavedChangesWarning({
    hasUnsavedChanges,
    message: "You have unsaved changes. Are you sure you want to leave this page?",
  });

  async function handleSubmit(formData: FormData) {
    const username = String(formData.get("username") || "").trim();
    if (!username) {
      toast({
        title: "Username required",
        description: "Please enter a valid username.",
        variant: "destructive",
      });
      return;
    }
    formData.set("username", username);
    formData.append("userId", userId || "");

    const result = await updateUserProfileAction(formData);

    if (result && "success" in result && result.success) {
      toast({
        title: "Success",
        description: "Your settings have been updated.",
      });
      // Reset unsaved changes state after successful save
      setHasUnsavedChanges(false);
      allowNavigation();
    } else {
      const err = String(result?.error || "");
      const lower = err.toLowerCase();
      const isDuplicate =
        lower.includes("duplicate key value violates unique constraint") ||
        lower.includes("users_username_key") ||
        (lower.includes("username") && lower.includes("already"));
      toast({
        title: isDuplicate ? "Username already taken" : "Error",
        description: isDuplicate
          ? "Please choose a different username."
          : "Failed to update settings. Please try again.",
        variant: "destructive",
      });
    }
  }

  async function handleDeactivate() {
    setIsDeactivating(true);
    try {
      // TODO: Implement account deactivation
      toast({
        title: "Account Deactivated",
        description: "Your account has been deactivated.",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to deactivate account. Please try again.",
        variant: "destructive",
      });
    }
    setIsDeactivating(false);
  }

  return (
    <div className="space-y-6">
      <form action={handleSubmit} id="settings-form" className="space-y-8">
        <div className="space-y-8">
          {/* Full Name */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 sm:gap-8 items-start">
            <div className="space-y-1">
              <label className="text-sm font-medium">Full Name</label>
              <p className="text-sm text-muted-foreground">
                Your first and last name.
              </p>
            </div>
            <div className="sm:col-span-3 grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              <Input
                name="firstName"
                defaultValue={user.firstName || ""}
                placeholder="First Name"
                onChange={handleFormChange}
              />
              <Input
                name="lastName"
                defaultValue={user.lastName || ""}
                placeholder="Last Name"
                onChange={handleFormChange}
              />
            </div>
          </div>

          {/* <div className="h-px bg-border" /> */}

          {/* Email Address */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 sm:gap-8 items-start">
            <div className="space-y-1">
              <label className="text-sm font-medium">Email Address</label>
              <p className="text-sm text-muted-foreground">
                Your email address for notifications.
              </p>
            </div>
            <div className="sm:col-span-3">
              <Input
                name="email"
                type="email"
                defaultValue={user.email || ""}
                placeholder="Email Address"
                disabled={true}
              />
            </div>
          </div>

          {/* <div className="h-px bg-border" /> */}

          {/* Username */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 sm:gap-8 items-start">
            <div className="space-y-1">
              <label className="text-sm font-medium">Username</label>
              <p className="text-sm text-muted-foreground">
                Your unique username on the platform.
              </p>
            </div>
            <div className="sm:col-span-3">
              <Input
                name="username"
                defaultValue={user.username || ""}
                placeholder="Username"
                required
                onChange={handleFormChange}
              />
            </div>
          </div>

          {/* <div className="h-px bg-border" /> */}

          {/* Timezone */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 sm:gap-8 items-start">
            <div className="space-y-1">
              <label className="text-sm font-medium">Timezone</label>
              <p className="text-sm text-muted-foreground">
                Your local timezone for accurate scheduling.
              </p>
            </div>
            <div className="sm:col-span-3">
              <Timezone
                defaultValue={user.timezone || ""}
                name="timezone"
                onValueChange={() => handleFormChange()}
              />
            </div>
          </div>
        </div>
        {/* <div className="flex justify-end">
          <SubmitButton />
        </div> */}
      </form>

      {/* Danger Zone */}
      <div className="mt-16 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 sm:gap-8 items-start">
          <div className="space-y-1">
            <h3 className="text-sm font-medium text-red-600">Danger Zone</h3>
            <p className="text-sm text-muted-foreground">
              Permanently delete your account and all of your content.
            </p>
          </div>
          <div className="sm:col-span-3">
            <Button
              variant="destructive"
              onClick={handleDeactivate}
              disabled={isDeactivating}
            >
              {isDeactivating ? (
                <Loader2 className="animate-spin mr-2" />
              ) : null}
              Deactivate Account
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
