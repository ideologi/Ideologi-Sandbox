"use client";

import { useState, useRef, useCallback } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/use-toast";
import { Loader2 } from "lucide-react";
import { DBUser } from "@/app/types/user";
import { ALLOWED_FILE_SIZE } from "@/app/lib/constants";
import { updateUserProfileAction } from "@/app/lib/actions/user";
import Image from "next/image";
import { getCsrfHeaders } from "@/app/lib/client/csrf";
import { useUserActions } from "@/app/hooks/useUserProfile";
import { useUnsavedChangesWarning } from "@/app/hooks/useUnsavedChangesWarning";

export type FormUser = {
  privyId: string;
  firstName: string | null;
  lastName: string | null;
  username: string | null;
  bio: string | null;
  location: string | null;
  timezone: string | null;
  profilePictureUrl: string | null;
  role: string | null; // "user", "admin", "superadmin"
  status: string | null; // "active", "inactive", "banned", "pending"
  socialLinks?: {
    bluesky?: string | null;
    instagram?: string | null;
    linkedin?: string | null;
    telegram?: string | null;
    discord?: string | null;
    farcaster?: string | null;
    [key: string]: string | null | undefined;
  } | null;
  keywords: string | null;
};

interface SocialLinks {
  linkedin?: string | null;
  instagram?: string | null;
  bluesky?: string | null;
  telegram?: string | null;
  discord?: string | null;
  farcaster?: string | null;
  [key: string]: string | null | undefined;
}

interface EditFormProps {
  user: DBUser;
  userId?: string; // If admin is editing someone else’s profile
  isAdmin?: boolean; // If true, show role/status fields
}

export default function EditForm({
  user,
  userId,
  isAdmin = false,
}: EditFormProps) {
  const { toast } = useToast();
  const [preview, setPreview] = useState(
    user.profilePictureUrl || "/assets/default_profile.svg"
  );
  const [uploadedImageUrl, setUploadedImageUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [keywords, setKeywords] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const dropzoneRef = useRef<HTMLLabelElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const { invalidateUserProfile } = useUserActions();
  
  // Track unsaved changes
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  
  // Warn user when navigating away with unsaved changes
  const { allowNavigation } = useUnsavedChangesWarning({
    hasUnsavedChanges,
    message: "You have unsaved changes. Are you sure you want to leave this page?",
  });
  
  // Handler to mark form as dirty when any field changes
  const handleFormChange = useCallback(() => {
    if (!hasUnsavedChanges) {
      setHasUnsavedChanges(true);
    }
  }, [hasUnsavedChanges]);

  const processFile = async (file: File) => {
    if (file.size > ALLOWED_FILE_SIZE) {
      toast({
        title: "File too large",
        description: `File size exceeds the maximum limit of 10MB. Your file is ${(file.size / (1024 * 1024)).toFixed(2)}MB.`,
        variant: "destructive",
      });
      return;
    }

    // Show preview
    const reader = new FileReader();
    reader.onloadend = () => {
      setPreview(reader.result as string);
    };
    reader.readAsDataURL(file);

    // Upload to R2 using the updated server-side handler
    try {
      setIsUploading(true);
      const filename = `${Date.now()}-${file.name}`;

      // Create FormData which is more reliable for file uploads
      const formData = new FormData();
      formData.append('file', file, file.name);

      // Use the server-side upload endpoint directly
      const response = await fetch(
        `/api/upload-image?filename=${encodeURIComponent(filename)}`,
        {
          method: "POST",
          body: formData,
          headers: {
            ...getCsrfHeaders(),
          },
          // Important: Don't set content-type header manually, let the browser set it with boundary
        }
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        console.error("Upload response:", response.status, errorData);

        // Show specific error message for file size limit
        if (response.status === 413) {
          toast({
            title: errorData.error || "File too large",
            description: errorData.details || "File size exceeds the maximum limit of 10MB.",
            variant: "destructive",
          });
          return;
        }

        throw new Error(errorData.details || `Upload failed with status: ${response.status}`);
      }

      const { url } = await response.json();
      setUploadedImageUrl(url);

      toast({
        title: "Image uploaded successfully",
        description: "Your profile picture has been updated.",
      });
    } catch (error) {
      console.error("Error uploading file:", error);
      toast({
        title: "Error",
        description: typeof error === 'object' && error !== null && 'message' in error
          ? String(error.message)
          : "Failed to upload image. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
    }
  };

  const handleFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (file) {
      await processFile(file);
    }
  };

  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      if (file.type.startsWith('image/')) {
        processFile(file);
      } else {
        toast({
          title: "Invalid file type",
          description: "Please upload an image file.",
          variant: "destructive",
        });
      }
    }
  }, [toast]);

  // Server action form submit
  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);

    const formData = new FormData(event.currentTarget);
    // If admin provided userId as a prop, add it to the form
    if (userId) {
      formData.set("userId", userId);
    }
    // If we have an uploaded image, override
    if (uploadedImageUrl) {
      formData.set("profilePictureUrl", uploadedImageUrl);
    }

    const result = await updateUserProfileAction(formData);
    setSubmitting(false);

    if (result.success) {
      // Reset unsaved changes state after successful save
      setHasUnsavedChanges(false);
      allowNavigation();
      
      toast({
        title: "Profile Updated",
        description: "Your profile has been updated successfully.",
      });

      // Trigger profile data refresh using React Query
      invalidateUserProfile();
    } else {
      toast({
        title: "Error",
        description: result.error || "Something went wrong.",
        variant: "destructive",
      });
    }
  }

  return (
    <div className="mx-auto p-4 sm:p-6">
      <div className="flex items-start justify-between gap-4 mb-4 max-w-6xl">
        <div className="space-y-1">
          <h2 className="text-xl font-semibold">Your Public Info</h2>
          <p className="text-sm text-muted-foreground">
            Update your photo and personal details here.
          </p>
        </div>
        <div className="flex-shrink-0">
          <Link href="/profile">
            <Button variant="outline" className="border border-black">
              Preview
            </Button>
          </Link>
        </div>
      </div>

      <div className="h-px bg-border mb-6" />

      <form id="profile-form" onSubmit={handleSubmit} onChange={handleFormChange} className="space-y-6 max-w-6xl">
        <div className="space-y-6">
          {/* Display Name */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 sm:gap-8 items-start">
            <div className="space-y-1">
              <label className="text-sm font-medium">
                Display name<span className="text-red-500">*</span>
              </label>
              <p className="text-sm text-muted-foreground">
                This will be displayed on your profile.
              </p>
            </div>
            <div className="sm:col-span-3">
              <Input
                name="displayName"
                defaultValue={user.displayName ?? ""}
                placeholder="Enter your display name"
                required
              />
            </div>
          </div>

          <div className="h-px bg-border" />

          {/* Photo Upload */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 sm:gap-8 items-start">
            <div className="space-y-1">
              <label className="text-sm font-medium">Profile Photo</label>
              <p className="text-sm text-muted-foreground">
                This will be displayed on your profile.
              </p>
            </div>
            <div className="sm:col-span-3 flex items-start gap-4">
              <div className="relative">
                <Avatar className="h-16 w-16">
                  <AvatarImage src={preview} alt="Profile picture" />
                  <AvatarFallback>
                    {user.username?.[0]?.toUpperCase() || "U"}
                  </AvatarFallback>
                </Avatar>
                {isUploading && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/30 rounded-full">
                    <Loader2 className="animate-spin h-8 w-8 text-white" />
                  </div>
                )}
              </div>
              <div className="flex-1">
                <label
                  ref={dropzoneRef}
                  htmlFor="photo-upload"
                  className={`border-2 border-dashed rounded-lg p-4 text-center w-full block cursor-pointer transition-colors ${isDragging ? "border-primary bg-primary/5" : "hover:border-primary/50"
                    }`}
                  onDragEnter={handleDragEnter}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                >
                  <input
                    id="photo-upload"
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <p>{isDragging ? "Drop your image here" : "Click to upload or drag and drop"}</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    SVG, PNG, JPG or GIF (max. 800x400px)
                  </p>
                </label>
              </div>
            </div>
          </div>

          <div className="h-px bg-border" />

          {/* Bio */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 sm:gap-8 items-start">
            <div className="space-y-1">
              <label className="text-sm font-medium">Bio</label>
              <p className="text-sm text-muted-foreground">
                Write a short introduction about yourself.
              </p>
            </div>
            <div className="sm:col-span-3">
              <Textarea
                name="bio"
                defaultValue={user.bio ?? ""}
                placeholder="Write a short introduction about yourself..."
                className="min-h-[150px] resize-none"
              />
            </div>
          </div>

          {/* Keywords */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 sm:gap-8 items-start">
            <div className="space-y-1">
              <label className="text-sm font-medium">Keywords</label>
              <p className="text-sm text-muted-foreground">
                Add keywords to help people find your profile.
              </p>
            </div>
            <div className="sm:col-span-3">
              <Textarea
                name="keywords"
                value={keywords}
                onChange={(e) => setKeywords(e.target.value)}
                placeholder="Write keywords of interest, separated by commas"
                className="min-h-[100px] resize-vertical"
              />
            </div>
          </div>

          <div className="h-px bg-border" />

          {/* Location + Timezone */}
          {/* <div className="grid grid-cols-4 gap-16 items-start">
            <div className="space-y-1">
              <label className="text-sm font-medium">Location & Timezone</label>
              <p className="text-sm text-muted-foreground">
                Where you are based and your local time.
              </p>
            </div>
            <div className="col-span-3 grid grid-cols-2 gap-4">
              <Input
                name="location"
                defaultValue={user.location ?? ""}
                placeholder="Your location"
              />
              <Timezone name="timezone" defaultValue={user.timezone ?? ""} />
            </div>
          </div> */}

          {/* Social Links */}
          <div className="space-y-3">
            {[
              { name: 'bluesky', icon: '/assets/bluesky.svg', label: 'Bluesky', placeholder: 'bsky.app/username' },
              { name: 'instagram', icon: '/assets/instagram.svg', label: 'Instagram', placeholder: 'instagram.com/username' },
              { name: 'linkedin', icon: '/assets/linkedin.svg', label: 'LinkedIn', placeholder: 'linkedin.com/in/username' },
              { name: 'telegram', icon: '/assets/telegram.svg', label: 'Telegram', placeholder: 't.me/username' },
              { name: 'discord', icon: '/assets/discord.svg', label: 'Discord', placeholder: 'discord.com/users/username' },
              { name: 'farcaster', icon: '/assets/farcaster.svg', label: 'Farcaster', placeholder: 'warpcast.com/username' },
            ].map((social) => (
              <div key={social.name} className="flex items-center gap-3">
                <div className="flex items-center gap-2 w-28 flex-shrink-0">
                  <div className="w-7 h-7 flex items-center justify-center">
                    <Image src={social.icon} alt={social.label} width={28} height={28} />
                  </div>
                  <span className="text-sm font-medium">{social.label}</span>
                </div>
                <Input
                  name={social.name}
                  defaultValue={(typeof user.socialLinks === 'object' && (user.socialLinks as Record<string, string | null | undefined>)?.[social.name]) || ""}
                  placeholder={social.placeholder}
                  className="flex-1"
                />
              </div>
            ))}
          </div>

          {/* Admin Controls */}
          {/* {isAdmin && (
            <div className="grid grid-cols-4 gap-8 items-start">
              <div className="space-y-1">
                <label className="text-sm font-medium">Admin Controls</label>
                <p className="text-sm text-muted-foreground">
                  Manage user role and status.
                </p>
              </div>
              <div className="col-span-3 grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Select name="role" defaultValue={user.role ?? "user"}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select role" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="user">User</SelectItem>
                      <SelectItem value="admin">Admin</SelectItem>
                      <SelectItem value="superadmin">Superadmin</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Select name="status" defaultValue={user.status ?? "active"}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="inactive">Inactive</SelectItem>
                      <SelectItem value="banned">Banned</SelectItem>
                      <SelectItem value="pending">Pending</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
          )} */}
        </div>

        {/* <div className="flex justify-end gap-4 pt-6 border-t">
          <Button variant="outline" type="button" asChild>
            <Link href="/profile">Cancel</Link>
          </Button>
          <SubmitButton />
        </div> */}
      </form>
    </div>
  );
}
