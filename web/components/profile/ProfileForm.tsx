"use client";

import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ProfileFormData,
  profileUpdateSchema,
  adminUpdateSchema,
} from "@/app/types/user";
import { useImageUpload } from "@/app/hooks/useImageUpload";
import { Form } from "@/components/ui/form";
import { updateUserProfileAction } from "@/app/lib/actions/user";
import { useToast } from "@/components/ui/use-toast";
import { DBUser } from "@/app/types/user";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import Timezone from "@/components/Timezone";

interface ProfileFormProps {
  user: DBUser;
  userId?: string;
  isAdmin?: boolean;
}

function SubmitButton() {
  const { pending } = useFormStatus();

  return (
    <Button type="submit" disabled={pending}>
      {pending ? <Loader2 className="animate-spin" /> : "Update"}
    </Button>
  );
}

export function ProfileForm({
  user,
  userId,
  isAdmin = false,
}: ProfileFormProps) {
  const { toast } = useToast();
  const { preview, uploadImage, setPreview } = useImageUpload({
    defaultImage: user.profilePictureUrl || "/assets/default_profile.svg",
  });

  const form = useForm<ProfileFormData>({
    resolver: zodResolver(isAdmin ? adminUpdateSchema : profileUpdateSchema),
    defaultValues: {
      profilePictureUrl: user.profilePictureUrl || "",
      firstName: user.firstName || "",
      lastName: user.lastName || "",
      username: user.username || "",
      bio: user.bio || "",
      location: user.location || "",
      timezone: user.timezone || "",
      // Individual social link fields for backward compatibility
      twitter: user.socialLinks?.twitter || "",
      linkedin: user.socialLinks?.linkedin || "",
      facebook: user.socialLinks?.facebook || "",
      instagram: user.socialLinks?.instagram || "",
      ...(isAdmin && {
        role: user.role,
        status: user.status,
      }),
    },
  });

  const onSubmit = async (data: ProfileFormData) => {
    try {
      const formData = new FormData();

      // Add all form fields
      Object.entries(data).forEach(([key, value]) => {
        if (value !== null && value !== undefined) {
          if (key === "socialLinks") {
            Object.entries(value).forEach(([network, url]) => {
              if (url) formData.append(network, url);
            });
          } else {
            formData.append(key, value.toString());
          }
        }
      });

      // Add userId if admin
      if (userId) {
        formData.append("userId", userId);
      }

      const result = await updateUserProfileAction(formData);

      if (result.success) {
        toast({
          title: "Profile Updated",
          description: "Your changes have been saved successfully.",
        });
      } else {
        throw new Error(result.error);
      }
    } catch (error) {
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "Something went wrong",
        variant: "destructive",
      });
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
        <Card className="p-4 space-y-4">
          {/* hidden userId */}
          <input type="hidden" name="userId" value={userId} />

          {/* Avatar + File input */}
          <div className="flex items-center space-x-4">
            <label htmlFor="picture" className="cursor-pointer">
              <Avatar className="w-24 h-24">
                <AvatarImage src={preview} alt="Profile picture" />
                <AvatarFallback>
                  {user.firstName?.[0]?.toUpperCase() || "U"}
                </AvatarFallback>
              </Avatar>
              <input
                id="picture"
                name="profilePictureUrl"
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    setPreview(URL.createObjectURL(file));
                  }
                }}
              />
            </label>

            <div>
              <p className="text-sm text-gray-500">*max size 2MB</p>
              <p className="text-sm text-gray-500">
                (jpeg, jpg, png, avif, webp)
              </p>
            </div>
          </div>

          {/* First & Last Name */}
          <div className="grid grid-cols-2 gap-4">
            <Input
              name="firstName"
              defaultValue={user.firstName ?? ""}
              placeholder="First Name"
            />
            <Input
              name="lastName"
              defaultValue={user.lastName ?? ""}
              placeholder="Last Name"
            />
          </div>

          {/* Username */}
          <Input
            name="username"
            defaultValue={user.username ?? ""}
            placeholder="Username"
          />

          {/* Bio */}
          <Textarea
            name="bio"
            defaultValue={user.bio ?? ""}
            placeholder="Bio"
            className="h-32"
          />

          {/* Location + Timezone */}
          <div className="grid grid-cols-2 gap-4">
            <Input
              name="location"
              defaultValue={user.location ?? ""}
              placeholder="Location"
            />
            <Timezone name="timezone" defaultValue={user.timezone ?? ""} />
          </div>

          {/* Show role + status only if isAdmin */}
          {isAdmin && (
            <div className="grid grid-cols-2 gap-4">
              <Select
                name="role"
                defaultValue={user.role ?? "user"} // fallback if null
              >
                <SelectTrigger>
                  <SelectValue placeholder="Role" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="user">User</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                  <SelectItem value="superadmin">Superadmin</SelectItem>
                </SelectContent>
              </Select>

              <Select
                name="status"
                defaultValue={user.status ?? "active"} // fallback if null
              >
                <SelectTrigger>
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                  <SelectItem value="banned">Banned</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Social Links */}
          {/* Let’s show some common fields. On the server side, you’ll combine them into JSON. */}
          <div className="grid grid-cols-2 gap-4">
            <Input
              name="twitter"
              defaultValue={typeof user.socialLinks === 'object' && user.socialLinks?.twitter || ""}
              placeholder="Twitter URL"
            />
            <Input
              name="linkedin"
              defaultValue={typeof user.socialLinks === 'object' && user.socialLinks?.linkedin || ""}
              placeholder="LinkedIn URL"
            />
            <Input
              name="facebook"
              defaultValue={typeof user.socialLinks === 'object' && user.socialLinks?.facebook || ""}
              placeholder="Facebook URL"
              className="col-span-1"
            />
            <Input
              name="instagram"
              defaultValue={typeof user.socialLinks === 'object' && user.socialLinks?.instagram || ""}
              placeholder="Instagram URL"
              className="col-span-1"
            />
          </div>

          {/* Buttons: aligned to the right, with a gap */}
          <div className="flex justify-end items-center gap-2 mt-6">
            <Button variant="outline">
              <Link href="/hyperlogues">Cancel</Link>
            </Button>

            <SubmitButton />
          </div>
        </Card>
      </form>
    </Form>
  );
}
