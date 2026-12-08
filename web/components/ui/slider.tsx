"use client";

import * as React from "react";
import { cn } from "app/lib/utils";
import Image from "next/image";

interface SliderProps {
  min?: number;
  max?: number;
  defaultValue?: number;
  step?: number;
  value?: number;
  className?: string;
  onChange?: (value: number) => void;
  disabled?: boolean;
}

export default function Slider({
  min = 0,
  max = 100,
  defaultValue = 50,
  step = 1,
  value,
  className,
  onChange,
  disabled = false,
}: SliderProps) {
  const [sliderValue, setSliderValue] = React.useState(value || defaultValue);
  const [isDragging, setIsDragging] = React.useState(false);
  const sliderRef = React.useRef<HTMLDivElement>(null);

  const handleMove = React.useCallback(
    (event: MouseEvent | TouchEvent) => {
      if (!isDragging || !sliderRef.current || disabled) return;

      const slider = sliderRef.current;
      const rect = slider.getBoundingClientRect();
      const clientX =
        "touches" in event ? event.touches[0].clientX : event.clientX;
      const position = (clientX - rect.left) / rect.width;
      const newValue =
        Math.round(
          Math.min(Math.max(position * (max - min) + min, min), max) / step
        ) * step;

      setSliderValue(newValue);
      onChange?.(newValue);
    },
    [isDragging, max, min, onChange, step, disabled]
  );

  const handleMouseUp = React.useCallback(() => {
    setIsDragging(false);
  }, []);

  React.useEffect(() => {
    if (isDragging) {
      window.addEventListener("mousemove", handleMove);
      window.addEventListener("touchmove", handleMove);
      window.addEventListener("mouseup", handleMouseUp);
      window.addEventListener("touchend", handleMouseUp);

      return () => {
        window.removeEventListener("mousemove", handleMove);
        window.removeEventListener("touchmove", handleMove);
        window.removeEventListener("mouseup", handleMouseUp);
        window.removeEventListener("touchend", handleMouseUp);
      };
    }
  }, [isDragging, handleMove, handleMouseUp]);

  const percentage = ((sliderValue - min) / (max - min)) * 100;
  const rightValue = Math.round(percentage);
  const leftValue = Math.round(100 - percentage);

  return (
    <div className={cn("w-full mx-auto mt-12 mb-4 ", className)}>
      <div className={cn("border-2 border-black rounded-lg overflow-hidden", disabled && "border-gray-300")}>
        <div className="flex items-center h-16">
          <div className="flex-shrink-0 w-32">
            <div className={cn("px-3 py-1 font-semibold text-center text-4xl", disabled && "text-gray-300")}>
              {leftValue}
            </div>
          </div>
          <div className={cn("flex-grow relative border-x-2 border-black h-full", disabled && "border-gray-300")}>
            <div
              ref={sliderRef}
              className={cn("h-full", disabled ? "cursor-not-allowed" : "cursor-pointer")}
              onMouseDown={(e) => {
                if (disabled) return;
                e.preventDefault();
                setIsDragging(true);
                handleMove(e.nativeEvent);
              }}
              onTouchStart={(e) => {
                if (disabled) return;
                setIsDragging(true);
                handleMove(e.nativeEvent);
              }}
            >
              <div
                className="absolute h-full"
                style={{ width: `${percentage}%` }}
              />
              <div
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-16 w-16 rounded-full flex items-center justify-center"
                style={{ left: `${percentage}%` }}
              >
                <div className={cn("absolute z-40 h-16 w-[2px]", disabled ? "bg-gray-300" : "bg-black")} />
                <Image
                  src="/assets/move-horizontal.svg"
                  alt="move-horizontal"
                  width={64}
                  height={64}
                  className={cn("absolute h-12 w-12 z-50", disabled && "opacity-50")}
                />
              </div>
            </div>
          </div>
          <div className="flex-shrink-0 w-32">
            <div className={cn("px-3 py-1 font-semibold text-center text-4xl", disabled && "text-gray-300")}>
              {rightValue}
            </div>
          </div>
        </div>
      </div>
      <div className="flex justify-between gap-2 mt-2 text-sm text-muted-foreground">
        <div className="text-xs text-muted-foreground mt-1 w-32 text-center">
          Mindshares
        </div>
        <div className="flex items-center gap-1">
          <Image
            src="/assets/info.svg"
            alt="info"
            width={10}
            height={10}
            className="h-4 w-4"
          />
          <span className="font-semibold">Note: </span> Please read both evaluations thoroughly before submiting your
          score.
        </div>
        <div className="text-xs text-muted-foreground mt-1 w-32 text-center">
          Mindshares
        </div>
      </div>
    </div>
  );
}
