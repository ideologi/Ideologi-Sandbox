"use client";

import * as React from "react";
import { Clock } from "lucide-react";
import Image from "next/image";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { cn } from "@/app/lib/utils";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Schedule } from "@/app/lib/types/hyperlogue";
import { TIME_SCALE_MINUTES } from "@/app/lib/constants";

interface TimePickerProps {
  date: Date | undefined;
  onChange: (date: Date | undefined, scheduleType: string) => void;
  className?: string;
  scheduleType: keyof Schedule;
  minTime?: Date;
}

export function TimePicker({
  date,
  onChange,
  className,
  scheduleType,
  minTime,
}: TimePickerProps) {
  const hours = Array.from({ length: 24 }, (_, i) =>
    i.toString().padStart(2, "0")
  );
  const minutes = Array.from(
    { length: Math.floor(60 / TIME_SCALE_MINUTES) },
    (_, i) => (i * TIME_SCALE_MINUTES).toString().padStart(2, "0")
  );

  // Safely get current hour and minute
  const getCurrentTime = () => {
    if (!date || !(date instanceof Date) || isNaN(date.getTime())) {
      return { hour: "00", minute: "00" };
    }
    const hour = date.getHours().toString().padStart(2, "0");
    const minute = (
      Math.floor(date.getMinutes() / TIME_SCALE_MINUTES) * TIME_SCALE_MINUTES
    )
      .toString()
      .padStart(2, "0");
    return { hour, minute };
  };

  const { hour: currentHour, minute: currentMinute } = getCurrentTime();

  // Check if selected date is the same as minTime's date
  const isSameDate = React.useMemo(() => {
    if (!date || !minTime) return false;

    // Create date-only copies for comparison (no time component)
    const dateOnly = new Date(date);
    dateOnly.setHours(0, 0, 0, 0);

    const minTimeOnly = new Date(minTime);
    minTimeOnly.setHours(0, 0, 0, 0);

    // Compare the dates without time components
    return dateOnly.getTime() === minTimeOnly.getTime();
  }, [date, minTime]);

  const handleTimeChange = (type: "hour" | "minute", value: string) => {
    try {
      let newDate: Date;

      if (!date || !(date instanceof Date) || isNaN(date.getTime())) {
        newDate = new Date();
      } else {
        newDate = new Date(date.getTime()); // Create a new date object to avoid mutations
      }

      if (type === "hour") {
        newDate.setHours(parseInt(value, 10));
      } else {
        newDate.setMinutes(parseInt(value, 10));
      }

      // Validate the new date
      if (isNaN(newDate.getTime())) {
        console.error("Invalid date created");
        return;
      }

      // Check if new time is before minTime when it matters
      if (
        minTime &&
        Object.prototype.toString.call(minTime) === '[object Date]' &&
        !isNaN(minTime.getTime()) &&
        isSameDate && newDate.getTime() < minTime.getTime()
      ) {
        const minDate = new Date(minTime.getTime());
        minDate.setMinutes(
          Math.ceil(minDate.getMinutes() / TIME_SCALE_MINUTES) *
          TIME_SCALE_MINUTES
        );
        onChange(minDate, scheduleType);
        return;
      }

      onChange(newDate, scheduleType);
    } catch (error) {
      console.error("Error handling time change:", error);
    }
  };

  // Filter hours based on minTime when on the same date
  const filteredHours = React.useMemo(() => {
    if (!minTime || Object.prototype.toString.call(minTime) !== '[object Date]' || isNaN(minTime.getTime())) {
      return hours;
    }

    // If dates are the same, filter hours before minTime
    if (isSameDate) {
      return hours.filter((hour) => parseInt(hour) >= minTime.getHours());
    }

    return hours;
  }, [hours, minTime, isSameDate]);

  // Filter minutes based on minTime when on the same hour of the same date
  const filteredMinutes = React.useMemo(() => {
    if (!minTime || !date) {
      return minutes;
    }

    // If on same date and same hour, filter minutes before minTime's minutes
    if (isSameDate && date.getHours() === minTime.getHours()) {
      return minutes.filter((minute) => parseInt(minute) >= minTime.getMinutes());
    }

    return minutes;
  }, [minutes, minTime, date, isSameDate]);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant={"outline"}
          className={cn(
            "w-[160px] justify-start text-left font-normal border-[#4C5563]",
            !date && "text-muted-foreground",
            className
          )}
        >
          <Image
            src="/assets/clock.svg"
            alt="Clock"
            width={16}
            height={16}
          />
          {date && date instanceof Date && !isNaN(date.getTime()) ? (
            <>
              {currentHour}
              <span className="text-muted-foreground">hr</span>
              {" : "}
              {currentMinute}
              <span className="text-muted-foreground">min</span>
            </>
          ) : (
            <span>Pick time</span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-3" align="start" side="right">
        <div className="flex gap-2">
          <div className="flex flex-col">
            <span className="text-sm text-muted-foreground mb-2">Hour</span>
            <Select
              value={currentHour}
              onValueChange={(value) => handleTimeChange("hour", value)}
            >
              <SelectTrigger className="w-[70px]">
                <SelectValue placeholder="Hour" />
              </SelectTrigger>
              <SelectContent>
                <ScrollArea className="h-[200px]">
                  {filteredHours.map((hour) => (
                    <SelectItem key={hour} value={hour}>
                      {hour}
                    </SelectItem>
                  ))}
                </ScrollArea>
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col">
            <span className="text-sm text-muted-foreground mb-2">Minute</span>
            <Select
              value={currentMinute}
              onValueChange={(value) => handleTimeChange("minute", value)}
            >
              <SelectTrigger className="w-[70px]">
                <SelectValue placeholder="Minute" />
              </SelectTrigger>
              <SelectContent>
                <ScrollArea className="h-[200px]">
                  {filteredMinutes.map((minute) => (
                    <SelectItem key={minute} value={minute}>
                      {minute}
                    </SelectItem>
                  ))}
                </ScrollArea>
              </SelectContent>
            </Select>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
