"use client";

import * as React from "react";
import { format } from "date-fns";
import { Calendar as CalendarIcon } from "lucide-react";
import { DateRange } from "react-day-picker";
import { useToast } from "@/components/ui/use-toast";

import { cn } from "@/app/lib/utils";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

interface DatePickerWithRangeProps {
  dateRange: DateRange | undefined;
  onDateRangeChange: (range: DateRange | undefined) => void;
  className?: string;
  minDate?: Date;
}

export function DatePickerWithRange({
  dateRange,
  onDateRangeChange,
  className,
  minDate,
}: DatePickerWithRangeProps) {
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

  const handleDateChange = (selectedRange: DateRange | undefined) => {
    if (selectedRange?.from) {
      // If selected date is before minDate (when provided), show error toast
      if (minDate && selectedRange.from < minDate) {
        toast({
          variant: "destructive",
          title: "Invalid date selection",
          description: `Start date must be after ${format(
            minDate,
            "MMMM d, yyyy"
          )}`,
        });
        return;
      }

      if (selectedRange.to && selectedRange.to < selectedRange.from) {
        toast({
          variant: "destructive",
          title: "Invalid date range",
          description: "End date cannot be before start date",
        });
        return;
      }
    }
    onDateRangeChange(selectedRange);
  };

  return (
    <div className={cn("grid gap-2", className)}>
      <Popover>
        <PopoverTrigger asChild>
          <Button
            id="date"
            variant="outline"
            className={cn(
              "w-[300px] justify-start text-left font-normal",
              !dateRange && "text-muted-foreground"
            )}
          >
            <CalendarIcon className="mr-2 h-4 w-4" />
            {dateRange?.from ? (
              dateRange.to ? (
                <>
                  {format(dateRange.from, "LLL dd, y")} -{" "}
                  {format(dateRange.to, "LLL dd, y")}
                </>
              ) : (
                format(dateRange.from, "LLL dd, y")
              )
            ) : (
              <span>Pick a date range</span>
            )}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar
            initialFocus
            mode="range"
            defaultMonth={dateRange?.from || today}
            selected={dateRange}
            onSelect={handleDateChange}
            numberOfMonths={2}
            fromDate={effectiveMinDate}
            disabled={{ before: effectiveMinDate }}
          />
        </PopoverContent>
      </Popover>
    </div>
  );
}
