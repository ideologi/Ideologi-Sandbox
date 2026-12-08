"use client";

import React from "react";
import Image from "next/image";
import { Button } from "@/components/ui/button";

interface ContentPushDownProps {
  title: string;
  description: string;
  ctaText?: string;
  ctaAction?: () => void;
  onHide: () => void;
  isVisible: boolean;
}

export default function ContentPushDown({
  title,
  description,
  ctaText,
  ctaAction,
  onHide,
  isVisible,
}: ContentPushDownProps) {
  if (!isVisible) return null;

  return (
    <div className="w-full border border-gray-200 rounded-lg py-4 px-4 sm:px-6 mb-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        {/* Icon + Content */}
        <div className="flex items-start gap-3 min-w-0">
          <div className="flex-shrink-0 flex items-center pt-0.5">
            <Image
              src="/assets/alert.svg"
              alt="Alert"
              width={32}
              height={32}
              className="w-6 h-6 sm:w-8 sm:h-8"
            />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-sm font-bold text-gray-900 mb-1">
              {title}
            </h3>
            <p className="text-sm text-gray-600 leading-relaxed">
              {description}
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-3 flex-shrink-0 self-end sm:self-auto">
          <button
            onClick={onHide}
            className="text-sm text-gray-500 hover:text-gray-700 transition-colors"
          >
            Hide
          </button>
          {ctaText && ctaAction && (
            <Button
              variant="outline"
              size="sm"
              onClick={ctaAction}
              className="border-2 border-gray-950 text-black font-bold hover:bg-gray-100"
            >
              {ctaText}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
