'use client';

import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { debounce } from "lodash";

export function SubmissionFilters() {
  const router = useRouter();
  const searchParams = useSearchParams();
  
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [claimStatus, setClaimStatus] = useState(searchParams.get('claimStatus') || 'all');
  const [sortBy, setSortBy] = useState(searchParams.get('sortBy') || 'createdAt');
  const [sortOrder, setSortOrder] = useState(searchParams.get('sortOrder') || 'desc');

  const updateUrl = useCallback(
    debounce((search: string, claimStatus: string, sortBy: string, sortOrder: string) => {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (claimStatus && claimStatus !== 'all') params.set('claimStatus', claimStatus);
      if (sortBy) params.set('sortBy', sortBy);
      if (sortOrder) params.set('sortOrder', sortOrder);
      
      router.push(`/admin/submissions?${params.toString()}`);
    }, 300),
    [router]
  );

  const isInitialMount = useRef(true);

  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }
    updateUrl(search, claimStatus, sortBy, sortOrder);
  }, [search, claimStatus, sortBy, sortOrder, updateUrl]);

  return (
    <div className="space-y-4 mb-6">
      <div className="flex flex-wrap gap-4">
        <div className="flex-1 min-w-[200px]">
          <Input
            placeholder="Search submissions..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        
        <Select value={claimStatus} onValueChange={setClaimStatus}>
          <SelectTrigger className="w-[140px]">
            <SelectValue placeholder="Claim Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="NOT_CLAIMED">Not Claimed</SelectItem>
            <SelectItem value="CLAIMED">Claimed</SelectItem>
            <SelectItem value="PENDING">Pending</SelectItem>
          </SelectContent>
        </Select>

        <Select value={sortBy} onValueChange={setSortBy}>
          <SelectTrigger className="w-[140px]">
            <SelectValue placeholder="Sort by" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="createdAt">Created Date</SelectItem>
            <SelectItem value="title">Title</SelectItem>
            <SelectItem value="rank">Rank</SelectItem>
            <SelectItem value="mindshare">Mindshare</SelectItem>
            <SelectItem value="rewardAmount">Reward Amount</SelectItem>
            <SelectItem value="claimStatus">Claim Status</SelectItem>
            <SelectItem value="updatedAt">Updated Date</SelectItem>
          </SelectContent>
        </Select>

        <Select value={sortOrder} onValueChange={setSortOrder}>
          <SelectTrigger className="w-[120px]">
            <SelectValue placeholder="Order" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="desc">Newest First</SelectItem>
            <SelectItem value="asc">Oldest First</SelectItem>
          </SelectContent>
        </Select>

        <Button
          variant="outline"
          onClick={() => {
            setSearch('');
            setClaimStatus('all');
            setSortBy('createdAt');
            setSortOrder('desc');
          }}
        >
          Reset Filters
        </Button>
      </div>
    </div>
  );
}