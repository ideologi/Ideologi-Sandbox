"use client";

import React from "react";
import { format } from "date-fns";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import Link from "next/link";

interface AuthorSectionProps {
  hyperlogue: any;
}

const AuthorSection: React.FC<AuthorSectionProps> = ({ hyperlogue }) => {
  const getDisplayName = () => {
    if (hyperlogue?.user.displayName) {
      return hyperlogue.user.displayName;
    }

    const firstName = hyperlogue?.user.firstName;
    const lastName = hyperlogue?.user.lastName;

    if (firstName && lastName) {
      return `${firstName} ${lastName}`;
    } else if (firstName) {
      return firstName;
    } else if (lastName) {
      return lastName;
    }

    return "Anon";
  };

  return (
    <div className="flex items-center justify-between gap-4 mb-2">
      <div className="flex items-center gap-2">
        <Link href={`/profile/${hyperlogue?.user.privyId}`}>
          <Avatar className="h-8 w-8">
            <AvatarImage
              src={hyperlogue?.user.profilePictureUrl ?? "/assets/default_profile.svg"}
              alt="Author"
            />
            <AvatarFallback>MJ</AvatarFallback>
          </Avatar>
        </Link>
        <span className="text-sm font-medium">
          {getDisplayName()}
          <div className="text-sm text-gray-500">
            {`@${hyperlogue?.user.username || "Anonymous"}`}
          </div>
        </span>
      </div>
      <span className="text-sm text-gray-600">
        Published on {format(new Date(), "MMMM d, yyyy")}
      </span>
    </div>
  );
};

export default AuthorSection;