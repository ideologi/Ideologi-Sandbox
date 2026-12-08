"use client";

import React from "react";
import { Card } from "@/components/ui/card";
import Jazzicon, { jsNumberForAddress } from "react-jazzicon";

interface MindsharesProps {
  leftValue: number;
  rightValue: number;
  onLeftChange: React.Dispatch<React.SetStateAction<number>>;
  onRightChange: React.Dispatch<React.SetStateAction<number>>;
  onReadAll: () => void;
}

export default function Mindshares({ leftValue, rightValue, onLeftChange, onRightChange, onReadAll }: MindsharesProps) {
  return (
    <div className="">
      <Card className="p-6 relative">
        <div className="flex justify-between items-start">
          <div className="flex items-start space-x-4 w-[45%]">
            <div className="relative">
              <Jazzicon diameter={60} seed={jsNumberForAddress("4554545")} />

              <div className="absolute top-full left-1/2 w-0.5 bg-gray-300 h-[calc(100%+2rem)] transform -translate-x-1/2"></div>
            </div>
            <div>
              <h2 className="text-xl font-bold">Apple Cosm</h2>
              <p className="text-sm text-gray-600 mt-1">
                What are things we are struggling with, roadblocks or items
                blocking us from progressing
              </p>
            </div>
          </div>
          <div className="absolute left-1/2 top-[40%] transform -translate-x-1/2 -translate-y-1/2 bg-black text-white rounded-full p-2">
            <span className="text-2xl font-bold">VS</span>
          </div>
          <div className="flex items-start space-x-4 w-[45%] justify-end text-right">
            <div>
              <h2 className="text-xl font-bold">Beek</h2>
              <p className="text-sm text-gray-600 mt-1">
                What are things we are struggling with, roadblocks or items
                blocking us from progressing
              </p>
            </div>
            <div className="relative">
              <Jazzicon diameter={60} seed={jsNumberForAddress("645656565")} />

              <div className="absolute top-full right-1/2 w-0.5 bg-gray-300 h-[calc(100%+2rem)] transform translate-x-1/2"></div>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
