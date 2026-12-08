"use client";

import Image from "next/image";
import Link from "next/link";
import { formatDate } from "@/app/lib/utils";
import { users } from "@/db/schema";
import type { InferSelectModel } from "drizzle-orm";

type User = InferSelectModel<typeof users>;

interface UserListProps {
  users: Array<{
    // TODO: fix user type
    following?: any;
    follower?: User;
    createdAt: string;
  }>;
  type: "connections" | "following";
}

export function UserList({ users, type }: UserListProps) {
  return (
    <div className="divide-y divide-gray-100">
      {users.map((relationship) => {
        const user =
          type === "following" ? relationship.following : relationship.follower;
        if (!user) return null;

        return (
          <div
            key={user.privyId}
            className="flex items-center justify-between py-4"
          >
            <div className="flex items-center gap-4">
              <div className="relative h-12 w-12">
                <Image
                  src={user.profilePictureUrl || "/assets/default_profile.svg"}
                  alt={user.username || "User"}
                  className="rounded-full object-cover"
                  fill
                />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <Link
                    href={`/profile/${user.privyId}`}
                    className="font-medium hover:underline"
                  >
                    {user.firstName} {user.lastName}
                  </Link>
                  <span className="text-sm text-gray-500">
                    @{user.username}
                  </span>
                </div>
                <p className="text-sm text-gray-600 line-clamp-2">
                  {user.bio || "No bio available"}
                </p>
              </div>
            </div>
            <div className="flex flex-col items-end gap-1">
              <div className="text-sm text-gray-600">
                {type === "following" ? "Following" : "Connected"}
              </div>
              <div className="text-sm text-gray-500">
                {formatDate(relationship.createdAt)}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
