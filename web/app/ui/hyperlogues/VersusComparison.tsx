"use client";

import { stripMarkdown } from "@/app/lib/utils";
import React from "react";
import Jazzicon, { jsNumberForAddress } from "react-jazzicon";

interface VersusComparisonProps {
  leftId: string;
  rightId: string;
  leftScore: number;
  leftName: string;
  leftAvatar: string;
  leftTitle?: string;
  rightScore: number;
  rightName: string;
  rightAvatar: string;
  rightTitle?: string;
  question: string;
  selectedSide?: 'left' | 'right';
  onSideSelect?: (side: 'left' | 'right') => void;
}

const VersusComparison = ({
  leftId,
  rightId,
  leftScore,
  leftName,
  leftAvatar,
  leftTitle = "Submission",
  rightScore,
  rightName,
  rightAvatar,
  rightTitle = "Submission",
  question,
  selectedSide = 'left',
  onSideSelect
}: VersusComparisonProps) => {
  return (
    <div className="mt-8 space-y-4">
      <div
        className="rounded-lg shadow-sm flex items-center overflow-hidden justify-between relative bg-white border-2 border-[#030612]"
      >
        {/* Center line */}
        <div className="absolute left-1/2 top-0 bottom-0 w-[2px] bg-[#030612]"></div>

        {/* Left side */}
        <div
          className={`flex items-center space-x-4 flex-1 p-4 cursor-pointer transition-colors overflow-hidden
            ${selectedSide === 'left' ? 'bg-gray-200' : 'hover:bg-gray-100'}`}
          onClick={() => selectedSide !== 'left' && onSideSelect?.('left')}
          style={{ maxWidth: '50%' }}
        >
          <div className="min-w-[60px] h-[60px] rounded-full overflow-hidden flex-shrink-0">
            <Jazzicon
              diameter={60}
              seed={jsNumberForAddress(leftId + leftTitle)}
            />
          </div>
          <div className="min-w-0 flex-1 overflow-hidden">
            <div className="font-semibold text-lg truncate mr-2" style={{ wordBreak: 'break-all', maxWidth: '100%', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{leftName}</div>
            <div className="text-gray-700 text-sm truncate" style={{ wordBreak: 'break-all', maxWidth: '100%', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{stripMarkdown(leftTitle)}</div>
          </div>
        </div>

        {/* VS badge */}
        <div className="absolute left-1/2 top-1/2 transform -translate-x-1/2 -translate-y-1/2 w-16 h-16 rounded-full overflow-hidden z-10">
          <div className="absolute inset-0 bg-black"></div>
          <div className="absolute inset-0 left-1/2"></div>
          <div className="absolute inset-0 flex items-center justify-center text-2xl font-bold text-white italic">
            VS
          </div>
        </div>

        {/* Right side */}
        <div
          className={`flex items-center space-x-4 flex-1 p-4 flex-row justify-end cursor-pointer transition-colors overflow-hidden
            ${selectedSide === 'right' ? 'bg-gray-200' : 'hover:bg-gray-100'}`}
          onClick={() => selectedSide !== 'right' && onSideSelect?.('right')}
          style={{ maxWidth: '50%' }}
        >
          <div className="min-w-0 flex-1 overflow-hidden">
            <div className="ml-6 font-semibold text-lg text-right truncate" style={{ wordBreak: 'break-all', maxWidth: '100%', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {rightName}
            </div>
            <div className="ml-6 text-gray-700 text-sm text-right truncate" style={{ wordBreak: 'break-all', maxWidth: '100%', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{stripMarkdown(rightTitle)}</div>
          </div>
          <div className="min-w-[60px] h-[60px] rounded-full overflow-hidden flex-shrink-0 ml-2">
            <Jazzicon
              diameter={60}
              seed={jsNumberForAddress(rightId + rightTitle)}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default VersusComparison;
