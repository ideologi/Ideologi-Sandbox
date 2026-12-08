"use client";

export const dynamic = 'force-dynamic';

import { Button } from "@/components/ui/button";
import { useState, useEffect, useCallback } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useForm } from "react-hook-form";
import { updateUser, fetchUsers, updateUserDbRole } from "@/app/lib/actions/user";
import { useSearchParams } from "next/navigation";
import { UserFilters } from "./user-filters";
import { useToast } from "@/components/ui/use-toast";

type UserFormData = {
  username?: string;
  email?: string;
  firstName?: string;
  lastName?: string;
  bio?: string;
  location?: string;
  timezone?: string;
  profilePictureUrl?: string;
  socialLinks?: {
    twitter?: string | null;
    linkedin?: string | null;
    facebook?: string | null;
    instagram?: string | null;
    telegram?: string | null;
    discord?: string | null;
  };
  status?: "active" | "inactive" | "banned" | "pending";
  isActive?: boolean;
  isBanned?: boolean;
  isEmailVerified?: boolean;
  tokenExchangeWhitelisted?: boolean;
};

function EditUserModal({ user, onClose, onSuccess }: { user: any; onClose: () => void; onSuccess: () => Promise<void> }) {
  const { register, handleSubmit, formState: { errors }, setValue } = useForm<UserFormData>({
    defaultValues: {
      username: user.username,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      bio: user.bio,
      location: user.location,
      timezone: user.timezone,
      profilePictureUrl: user.profilePictureUrl,
      socialLinks: user.socialLinks,
      status: user.status,
      isActive: user.isActive,
      isBanned: user.isBanned,
      isEmailVerified: user.isEmailVerified,
      tokenExchangeWhitelisted: user.tokenExchangeWhitelisted,
    },
  });

  const [selectedRole, setSelectedRole] = useState<string>(user.role || "user");
  const [isSaving, setIsSaving] = useState(false);
  const { toast } = useToast();

  const onSubmit = async (data: UserFormData) => {
    setIsSaving(true);

    // Update DB role if changed
    if (selectedRole !== (user.role || "user")) {
      const roleResult = await updateUserDbRole(user.privyId, selectedRole);
      if (!roleResult.success) {
        toast({
          title: "Error",
          description: roleResult.error || "Failed to update role",
          variant: "destructive",
        });
        setIsSaving(false);
        return;
      }
    }

    const result = await updateUser(user.privyId, data);
    if (result.success) {
      toast({
        title: "Success",
        description: "User details updated successfully",
      });
      await onSuccess();
      onClose();
    } else {
      toast({
        title: "Error",
        description: result.error || "Failed to update user",
        variant: "destructive",
      });
    }
    setIsSaving(false);
  };

  return (
    <DialogContent className="max-w-[1200px] p-8 max-h-[85vh] overflow-y-auto">
      <DialogHeader className="mb-6">
        <DialogTitle className="text-2xl font-semibold">Edit User Details</DialogTitle>
      </DialogHeader>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">
        <div className="flex gap-8">
          <div className="flex-1 space-y-6">
            <div className="space-y-2">
              <Label htmlFor="firstName" className="text-sm font-medium">First Name</Label>
              <Input id="firstName" {...register("firstName")} className="h-10" />
              {errors.firstName && <p className="text-red-500 text-sm">{errors.firstName.message}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="lastName" className="text-sm font-medium">Last Name</Label>
              <Input id="lastName" {...register("lastName")} className="h-10" />
              {errors.lastName && <p className="text-red-500 text-sm">{errors.lastName.message}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="userId" className="text-sm font-medium">User ID</Label>
              <Input id="userId" value={user.privyId} readOnly className="h-10 bg-gray-50" />
            </div>

            <div className="space-y-2">
              <Label htmlFor="email" className="text-sm font-medium">
                Email <span className="text-red-500">*</span>
              </Label>
              <Input 
                id="email" 
                type="email" 
                {...register("email", { 
                  required: "Email is required",
                  pattern: {
                    value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                    message: "Invalid email address"
                  }
                })} 
                className={`h-10 ${errors.email ? 'ring-2 ring-red-500' : ''}`}
              />
              {errors.email && <p className="text-red-500 text-sm">{errors.email.message}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="username" className="text-sm font-medium">
                Username <span className="text-red-500">*</span>
              </Label>
              <Input 
                id="username" 
                {...register("username", { 
                  required: "Username is required",
                  minLength: {
                    value: 3,
                    message: "Username must be at least 3 characters"
                  }
                })} 
                className={`h-10 ${errors.username ? 'ring-2 ring-red-500' : ''}`}
              />
              {errors.username && <p className="text-red-500 text-sm">{errors.username.message}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="walletAddress" className="text-sm font-medium">Wallet Address</Label>
              <Input
                id="walletAddress"
                value={user.walletAddress || "Not set"}
                readOnly
                className="h-10 bg-gray-50 font-mono text-xs"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="dbRole" className="text-sm font-medium">Role</Label>
              <Select
                value={selectedRole}
                onValueChange={setSelectedRole}
              >
                <SelectTrigger className="h-10">
                  <SelectValue placeholder="Select role" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="user">User</SelectItem>
                  <SelectItem value="moderator">Moderator</SelectItem>
                  <SelectItem value="maintainer">Maintainer</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                </SelectContent>
              </Select>
              {selectedRole !== (user.role || "user") && (
                <p className="text-sm text-blue-600">Role will be updated on save</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="location" className="text-sm font-medium">Location</Label>
              <Input id="location" {...register("location")} className="h-10" />
              {errors.location && <p className="text-red-500 text-sm">{errors.location.message}</p>}
            </div>
          </div>

          <div className="flex-1 space-y-6">
            <div className="space-y-2">
              <Label htmlFor="timezone" className="text-sm font-medium">Timezone</Label>
              <Input id="timezone" {...register("timezone")} className="h-10" />
              {errors.timezone && <p className="text-red-500 text-sm">{errors.timezone.message}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="profilePictureUrl" className="text-sm font-medium">Profile Picture URL</Label>
              <Input id="profilePictureUrl" {...register("profilePictureUrl")} className="h-10" />
              {errors.profilePictureUrl && <p className="text-red-500 text-sm">{errors.profilePictureUrl.message}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="bio" className="text-sm font-medium">Bio</Label>
              <Textarea id="bio" {...register("bio")} className="min-h-[100px] resize-none" />
              {errors.bio && <p className="text-red-500 text-sm">{errors.bio.message}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="status" className="text-sm font-medium">Status</Label>
              <Select onValueChange={(value) => setValue("status", value as any)} defaultValue={user.status}>
                <SelectTrigger className="h-10">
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

            <div className="space-y-4 pt-4">
              <div className="flex items-center space-x-2">
                <Switch id="isActive" {...register("isActive")} />
                <Label htmlFor="isActive" className="text-sm font-medium">Active</Label>
              </div>
              <div className="flex items-center space-x-2">
                <Switch id="isBanned" {...register("isBanned")} />
                <Label htmlFor="isBanned" className="text-sm font-medium">Banned</Label>
              </div>
              <div className="flex items-center space-x-2">
                <Switch id="isEmailVerified" {...register("isEmailVerified")} />
                <Label htmlFor="isEmailVerified" className="text-sm font-medium">Email Verified</Label>
              </div>
              <div className="flex items-center space-x-2">
                <Switch id="tokenExchangeWhitelisted" {...register("tokenExchangeWhitelisted")} />
                <Label htmlFor="tokenExchangeWhitelisted" className="text-sm font-medium">Token Exchange Whitelisted</Label>
              </div>
            </div>
          </div>
        </div>

        <div className="border-t pt-6 flex justify-end space-x-4">
          <Button variant="outline" type="button" onClick={onClose} disabled={isSaving}>Cancel</Button>
          <Button type="submit" disabled={isSaving}>
            {isSaving ? "Saving..." : "Save Changes"}
          </Button>
        </div>
      </form>
    </DialogContent>
  );
}

export default function UsersPage() {
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [data, setData] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pagination, setPagination] = useState({
    page: 1,
    pageSize: 20,
    totalCount: 0,
    totalPages: 0,
    hasNextPage: false,
    hasPrevPage: false,
  });
  const searchParams = useSearchParams();

  const loadUsers = useCallback(async (page?: number) => {
    const currentPage = page || parseInt(searchParams.get("page") || "1", 10);
    const result = await fetchUsers({
      search: searchParams.get("search")?.toString(),
      sortBy: searchParams.get("sortBy")?.toString(),
      sortOrder: searchParams.get("sortOrder")?.toString(),
      page: currentPage.toString(),
      pageSize: "20",
    });
    if (result.success) {
      setData(result.data || []);
      if (result.pagination) {
        setPagination(result.pagination);
      }
    } else {
      setError(result.error || null);
    }
  }, [searchParams]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers, searchParams]);

  const handleSuccess = async () => {
    await loadUsers();
  };

  if (error) {
    return (
      <div className="p-4">
        <p className="text-red-500">Error: {error}</p>
      </div>
    );
  }

  const handlePageChange = (newPage: number) => {
    loadUsers(newPage);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-3xl font-bold tracking-tight">Users</h2>
        <div className="text-sm text-gray-600">
          Showing {data.length > 0 ? ((pagination.page - 1) * pagination.pageSize) + 1 : 0} - {Math.min(pagination.page * pagination.pageSize, pagination.totalCount)} of {pagination.totalCount} users
        </div>
      </div>

      <UserFilters />

      <div className="rounded-md border">
        <table className="w-full">
          <thead className="bg-gray-50">
            <tr>
              <th className="py-3 px-4 text-left text-sm font-medium text-gray-500">First Name</th>
              <th className="py-3 px-4 text-left text-sm font-medium text-gray-500">Last Name</th>
              <th className="py-3 px-4 text-left text-sm font-medium text-gray-500">Username</th>
              <th className="py-3 px-4 text-left text-sm font-medium text-gray-500">Email</th>
              <th className="py-3 px-4 text-left text-sm font-medium text-gray-500">User ID</th>
              <th className="py-3 px-4 text-left text-sm font-medium text-gray-500">Role</th>
              <th className="py-3 px-4 text-left text-sm font-medium text-gray-500">Created At</th>
              <th className="py-3 px-4 text-left text-sm font-medium text-gray-500">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {data.map((user) => (
              <tr key={user.privyId} className="hover:bg-gray-50">
                <td className="py-4 px-4 text-sm">{user.firstName}</td>
                <td className="py-4 px-4 text-sm">{user.lastName}</td>
                <td className="py-4 px-4 text-sm">{user.username}</td>
                <td className="py-4 px-4 text-sm">{user.email}</td>
                <td className="py-4 px-4 font-mono text-xs">{user.privyId}</td>
                <td className="py-4 px-4 text-sm">
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                    user.role === "admin" ? "bg-purple-100 text-purple-800" :
                    user.role === "maintainer" ? "bg-blue-100 text-blue-800" :
                    user.role === "moderator" ? "bg-green-100 text-green-800" :
                    "bg-gray-100 text-gray-800"
                  }`}>
                    {(user.role || "user").charAt(0).toUpperCase() + (user.role || "user").slice(1)}
                  </span>
                </td>
                <td className="py-4 px-4 text-sm">{user.createdAt}</td>
                <td className="py-4 px-4 text-sm">
                  <Dialog open={selectedUser?.privyId === user.privyId} onOpenChange={(open) => !open && setSelectedUser(null)}>
                    <DialogTrigger asChild>
                      <Button size="sm" onClick={() => setSelectedUser(user)}>Edit</Button>
                    </DialogTrigger>
                    {selectedUser?.privyId === user.privyId && (
                      <EditUserModal user={user} onClose={() => setSelectedUser(null)} onSuccess={handleSuccess} />
                    )}
                  </Dialog>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination Controls */}
      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-between border-t pt-4">
          <div className="text-sm text-gray-700">
            Page {pagination.page} of {pagination.totalPages}
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => handlePageChange(pagination.page - 1)}
              disabled={!pagination.hasPrevPage}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handlePageChange(pagination.page + 1)}
              disabled={!pagination.hasNextPage}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
