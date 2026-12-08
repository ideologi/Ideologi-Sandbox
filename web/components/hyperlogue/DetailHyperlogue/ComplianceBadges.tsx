"use client";
import React from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

interface ComplianceBadgesProps {
  hasAgreedToLicense: boolean;
  shouldJoin: boolean;
  onLicenseClick: (e: React.MouseEvent) => void;
}

const ComplianceBadges: React.FC<ComplianceBadgesProps> = ({
  hasAgreedToLicense,
  shouldJoin,
  onLicenseClick,
}) => {
  return (
    <div className="h-12 border border-gray-300 rounded-md px-3 flex items-center bg-white">
      <div className="flex items-center gap-3 w-full">
        <Checkbox
          id="cc-license"
          checked={hasAgreedToLicense || !shouldJoin}
          onClick={shouldJoin ? onLicenseClick : undefined}
          disabled={!shouldJoin}
          className="h-6 w-6"
        />
        <Label
          htmlFor="cc-license"
          className="text-base font-semibold cursor-pointer underline text-gray-900"
          onClick={shouldJoin ? onLicenseClick : undefined}
        >
          Creative Commons Attribution 4.0 Attribution-NonCommercial-ShareAlike
        </Label>
      </div>
    </div>
  );
};

export default ComplianceBadges;
