"use client";
import React from "react";

interface ParticipantsPanelProps {
  minParticipants?: number;
  maxParticipants?: number;
  currentMaxParticipants: number;
  matchesToEvaluate?: number;
  isInitiator: boolean;
  isIncreaseDisabled: boolean;
  onMaxParticipantsChange: (value: number) => void;
}

const ParticipantsPanel: React.FC<ParticipantsPanelProps> = ({
  minParticipants = 0,
  maxParticipants = 0,
  currentMaxParticipants,
  matchesToEvaluate = 5,
  isInitiator,
  isIncreaseDisabled,
  onMaxParticipantsChange,
}) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-16">
      <div className="space-y-6">
        <div>
          <p className="text-gray-500 mb-4 font-medium">Number of Participants</p>
          {isInitiator ? (
            <div className="flex gap-3">
              <div className="w-[140px]">
                <input
                  type="number"
                  value={minParticipants}
                  placeholder="Minimum"
                  disabled
                  className="h-12 text-xl text-gray-500 bg-white border-gray-300"
                />
              </div>
              <div className="w-[140px]">
                <input
                  type="number"
                  value={currentMaxParticipants}
                  placeholder="Maximum"
                  onChange={(e) => onMaxParticipantsChange(Number(e.target.value))}
                  className={`h-12 text-xl border-gray-300 ${isIncreaseDisabled ? 'text-gray-500 bg-gray-50' : 'text-gray-900'}`}
                  min={minParticipants || 7}
                  max={1000}
                  disabled={isIncreaseDisabled}
                />
              </div>
            </div>
          ) : (
            <div className="flex gap-3">
              <div className="w-[140px]">
                <div className="text-sm text-gray-500 mb-1">Minimum</div>
                <div className="text-xl font-semibold">{minParticipants}</div>
              </div>
              <div className="w-[140px]">
                <div className="text-sm text-gray-500 mb-1">Maximum</div>
                <div className="text-xl font-semibold">{currentMaxParticipants || maxParticipants || 100}</div>
              </div>
            </div>
          )}
        </div>

        <div>
          <p className="text-gray-500 mb-4 font-medium">Number of Matches to Evaluate</p>
          <div className="w-[140px]">
            <div className="text-xl font-semibold">{matchesToEvaluate}</div>
          </div>
        </div>
      </div>

      {/* right side reserved for agreement checkbox in parent */}
    </div>
  );
};

export default ParticipantsPanel;
