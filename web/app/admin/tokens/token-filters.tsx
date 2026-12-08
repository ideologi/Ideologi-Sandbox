"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { X } from "lucide-react";
import { debounce } from "lodash";

export function TokenFilters() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [active, setActive] = useState(searchParams.get("active") || "all");
  const [creationAllowed, setCreationAllowed] = useState(searchParams.get("creationAllowed") || "all");
  const [sortBy, setSortBy] = useState(searchParams.get("sortBy") || "name");
  const [sortOrder, setSortOrder] = useState(searchParams.get("sortOrder") || "asc");

  // Create a debounced function for updating the URL
  const updateUrl = useCallback(
    debounce((search: string, active: string, creationAllowed: string, sortBy: string, sortOrder: string) => {
      const params = new URLSearchParams();
      
      if (search) params.set("search", search);
      if (active && active !== "all") params.set("active", active);
      if (creationAllowed && creationAllowed !== "all") params.set("creationAllowed", creationAllowed);
      if (sortBy) params.set("sortBy", sortBy);
      if (sortOrder) params.set("sortOrder", sortOrder);
      
      router.push(`${pathname}?${params.toString()}`, { scroll: false });
    }, 200), // Reduced debounce time for quicker feedback
    [router, pathname]
  );

  // Skip the initial mount to avoid triggering a navigation loop
  const isInitialMount = useRef(true);

  // Update URL whenever any filter changes
  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }
    updateUrl(search, active, creationAllowed, sortBy, sortOrder);
  }, [search, active, creationAllowed, sortBy, sortOrder, updateUrl]);

  // Reset all filters
  const handleReset = () => {
    setSearch("");
    setActive("all");
    setCreationAllowed("all");
    setSortBy("name");
    setSortOrder("asc");
    
    // Immediately update URL instead of waiting for debounce
    const params = new URLSearchParams();
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  };

  return (
    <div className="mb-6 space-y-4">
      <div className="flex items-end gap-4 flex-wrap">
        <div className="flex-1 min-w-[200px]">
          <Label htmlFor="search" className="mb-2 block">
            Search
          </Label>
          <Input
            id="search"
            placeholder="Search by name, symbol, or address"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="w-[150px]">
          <Label htmlFor="active" className="mb-2 block">
            Status
          </Label>
          <Select value={active} onValueChange={setActive}>
            <SelectTrigger id="active">
              <SelectValue placeholder="Filter by status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="true">Active</SelectItem>
              <SelectItem value="false">Inactive</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="w-[170px]">
          <Label htmlFor="creationAllowed" className="mb-2 block">
            Creation Allowed
          </Label>
          <Select value={creationAllowed} onValueChange={setCreationAllowed}>
            <SelectTrigger id="creationAllowed">
              <SelectValue placeholder="Filter by permission" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="true">Allowed</SelectItem>
              <SelectItem value="false">Not allowed</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="w-[150px]">
          <Label htmlFor="sortBy" className="mb-2 block">
            Sort By
          </Label>
          <Select value={sortBy} onValueChange={setSortBy}>
            <SelectTrigger id="sortBy">
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="name">Name</SelectItem>
              <SelectItem value="symbol">Symbol</SelectItem>
              <SelectItem value="createdAt">Created At</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="w-[150px]">
          <Label htmlFor="sortOrder" className="mb-2 block">
            Sort Order
          </Label>
          <Select value={sortOrder} onValueChange={setSortOrder}>
            <SelectTrigger id="sortOrder">
              <SelectValue placeholder="Sort order" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="asc">Ascending</SelectItem>
              <SelectItem value="desc">Descending</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div>
          <Button
            variant="outline"
            onClick={handleReset}
            className="mb-px h-10"
          >
            <X className="mr-2 h-4 w-4" />
            Reset
          </Button>
        </div>
      </div>
    </div>
  );
}
