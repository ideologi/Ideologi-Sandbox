"use client";

import * as React from "react";
import { format } from "date-fns";
import { Calendar as CalendarIcon } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";

import { cn } from "@/app/lib/utils";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

interface DatePickerProps {
  date: Date | undefined;
  onChange: (date: Date | undefined) => void;
  minDate?: Date; // Optional minimum date
}

export function DatePicker({ date, onChange, minDate }: DatePickerProps) {
  const { toast } = useToast();

  // Get today's date at midnight for consistent comparison
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Use the later date between today and minDate (if provided)
  const effectiveMinDate = minDate
    ? minDate > today
      ? minDate
      : today
    : today;

  const handleDateSelect = (selectedDate: Date | undefined) => {
    if (selectedDate) {
      // For comparison, create new date objects with time set to midnight
      const selectedMidnight = new Date(selectedDate);
      selectedMidnight.setHours(0, 0, 0, 0);
      
      let minDateMidnight;
      if (minDate) {
        minDateMidnight = new Date(minDate);
        minDateMidnight.setHours(0, 0, 0, 0);
      }
      
      // If selected date is before minDate (when provided), show error toast
      if (minDate && minDateMidnight && selectedMidnight < minDateMidnight) {
        toast({
          variant: "destructive",
          title: "Invalid date selection",
          description: `Please select a date on or after ${format(
            minDate,
            "MMMM d, yyyy"
          )}`,
        });
        return;
      }

      // Preserve the existing time if we have a current date
      if (date) {
        const newDate = new Date(selectedDate);
        newDate.setHours(date.getHours());
        newDate.setMinutes(date.getMinutes());
        newDate.setSeconds(0);
        newDate.setMilliseconds(0);
        
        // If new date is same as minDate and time is before minDate's time, adjust time
        if (minDate && 
            newDate.getDate() === minDate.getDate() && 
            newDate.getMonth() === minDate.getMonth() && 
            newDate.getFullYear() === minDate.getFullYear() && 
            newDate < minDate) {
          newDate.setHours(minDate.getHours());
          newDate.setMinutes(minDate.getMinutes());
        }
        
        onChange(newDate);
      } else {
        // Set default time to start of the day
        selectedDate.setHours(0);
        selectedDate.setMinutes(0);
        selectedDate.setSeconds(0);
        selectedDate.setMilliseconds(0);
        
        // If new date is same as minDate, use minDate's time
        if (minDate && 
            selectedDate.getDate() === minDate.getDate() && 
            selectedDate.getMonth() === minDate.getMonth() && 
            selectedDate.getFullYear() === minDate.getFullYear()) {
          selectedDate.setHours(minDate.getHours());
          selectedDate.setMinutes(minDate.getMinutes());
        }
        
        onChange(selectedDate);
      }
    } else {
      onChange(undefined);
    }
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant={"outline"}
          className={cn("w-fit max-w-[280px] justify-start text-left border border-[#4C5563]")}
        >
          <CalendarIcon className="mr-2 h-4 w-4" />
          {date ? format(date, "MMMM d, yyyy") : <span>Select Date</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" side="right" align="start">
        <Calendar
          mode="single"
          selected={date}
          onSelect={handleDateSelect}
          initialFocus
          fromDate={effectiveMinDate}
          disabled={{ before: effectiveMinDate }}
        />
      </PopoverContent>
    </Popover>
  );
}
