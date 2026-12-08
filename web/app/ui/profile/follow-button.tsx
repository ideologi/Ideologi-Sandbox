"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { followUser, unfollowUser } from "@/app/lib/actions/community";
import { useToast } from "@/components/ui/use-toast";

interface FollowButtonProps {
  targetUserId: string;
  initialStatus: string;
}

export function FollowButton({
  targetUserId,
  initialStatus,
}: FollowButtonProps) {
  const [status, setStatus] = useState(initialStatus);
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  const handleFollow = async () => {
    setIsLoading(true);
    try {
      const result = await followUser(targetUserId);
      if (result.success) {
        setStatus("following");
        toast({
          title: "Success",
          description: "You are now following this user",
        });
      } else {
        throw new Error(result.error);
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to follow user",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleUnfollow = async () => {
    setIsLoading(true);
    try {
      const result = await unfollowUser(targetUserId);
      if (result.success) {
        setStatus("none");
        toast({
          title: "Success",
          description: "You have unfollowed this user",
        });
      } else {
        throw new Error(result.error);
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to unfollow user",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  if (status === "following" || status === "connected") {
    return (
      <Button variant="outline" onClick={handleUnfollow} disabled={isLoading}>
        {status === "connected" ? "Connected" : "Following"}
      </Button>
    );
  }

  return (
    <Button onClick={handleFollow} disabled={isLoading}>
      Follow
    </Button>
  );
}
