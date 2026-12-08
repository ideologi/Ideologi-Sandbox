"use client";

import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback } from "react";

export function UserFilters() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const { replace } = useRouter();

  const createQueryString = useCallback(
    (name: string, value: string) => {
      const params = new URLSearchParams(searchParams);
      if (value) {
        params.set(name, value);
      } else {
        params.delete(name);
      }
      // Reset to page 1 when filters change
      if (name !== 'page') {
        params.set('page', '1');
      }
      return params.toString();
    },
    [searchParams]
  );

  return (
    <div className="flex gap-4 mb-6">
      <div className="flex-1">
        <Input
          placeholder="Search users..."
          defaultValue={searchParams.get("search")?.toString()}
          onChange={(e) => {
            replace(`${pathname}?${createQueryString("search", e.target.value)}`);
          }}
        />
      </div>
      <div className="w-[180px]">
        <Select
          defaultValue={searchParams.get("sortBy")?.toString() || "createdAt"}
          onValueChange={(value) => {
            replace(`${pathname}?${createQueryString("sortBy", value)}`);
          }}
        >
          <SelectTrigger>
            <SelectValue placeholder="Sort by" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="createdAt">Created Date</SelectItem>
            <SelectItem value="username">Username</SelectItem>
            <SelectItem value="email">Email</SelectItem>
            <SelectItem value="firstName">First Name</SelectItem>
            <SelectItem value="lastName">Last Name</SelectItem>
            <SelectItem value="role">Role</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="w-[180px]">
        <Select
          defaultValue={searchParams.get("sortOrder")?.toString() || "desc"}
          onValueChange={(value) => {
            replace(`${pathname}?${createQueryString("sortOrder", value)}`);
          }}
        >
          <SelectTrigger>
            <SelectValue placeholder="Sort order" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="desc">Descending</SelectItem>
            <SelectItem value="asc">Ascending</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
