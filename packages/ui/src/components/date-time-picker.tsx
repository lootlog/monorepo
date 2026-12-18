"use client";

import * as React from "react";
import { format, type Locale } from "date-fns";
import { pl } from "date-fns/locale";
import { CalendarIcon, X } from "lucide-react";
import { cn } from "cn";
import { Button } from "@lootlog/ui/components/button";
import { Calendar } from "@lootlog/ui/components/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@lootlog/ui/components/popover";
import { Input } from "@lootlog/ui/components/input";
import { Label } from "@lootlog/ui/components/label";
import type { Matcher } from "react-day-picker";

export interface DateTimePickerProps extends Pick<
  React.ComponentProps<typeof PopoverTrigger>,
  "id" | "aria-invalid" | "aria-describedby"
> {
  value?: Date;
  onChange?: (date: Date | undefined) => void;
  placeholder: string;
  className?: string;
  size?: "default" | "lg";
  disabled?: Matcher | Matcher[];
  locale?: Locale;
  min?: Date;
  max?: Date;
  minuteStep?: number;
  timeLabel: string;
  clearLabel: string;
  required?: boolean;
}

const getCurrentTimeValue = () => format(new Date(), "HH:mm");

const getDisabledDays = (
  disabled: Matcher | Matcher[] | undefined,
  min: Date | undefined,
  max: Date | undefined,
): Matcher | Matcher[] | undefined => {
  const rangeMatchers: Matcher[] = [];

  if (min) {
    const minDay = new Date(min);
    minDay.setHours(0, 0, 0, 0);
    rangeMatchers.push({ before: minDay });
  }

  if (max) {
    const maxDay = new Date(max);
    maxDay.setHours(23, 59, 59, 999);
    rangeMatchers.push({ after: maxDay });
  }

  if (disabled) {
    rangeMatchers.push(...(Array.isArray(disabled) ? disabled : [disabled]));
  }

  return rangeMatchers.length > 0 ? rangeMatchers : undefined;
};

export function DateTimePicker({
  value,
  onChange,
  placeholder,
  className,
  size,
  disabled,
  locale = pl,
  min,
  max,
  minuteStep = 1,
  timeLabel,
  clearLabel,
  required = false,
  id,
  "aria-invalid": invalid,
  "aria-describedby": describedBy,
}: DateTimePickerProps) {
  const timeId = React.useId();
  const [open, setOpen] = React.useState(false);

  const [timeDraft, setTimeDraft] = React.useState(getCurrentTimeValue);

  const timeValue = value ? format(value, "HH:mm") : timeDraft;

  const handleDateSelect = (date: Date | undefined) => {
    if (!date) {
      onChange?.(undefined);

      return;
    }

    const [hours, minutes] = timeValue.split(":").map(Number);
    const newDate = new Date(date);
    newDate.setHours(hours ?? 0, minutes ?? 0, 0, 0);
    onChange?.(newDate);
  };

  const handleTimeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newTime = e.target.value;
    setTimeDraft(newTime);

    if (value) {
      const [hours, minutes] = newTime.split(":").map(Number);
      const newDate = new Date(value);
      newDate.setHours(hours ?? 0, minutes ?? 0, 0, 0);
      onChange?.(newDate);
    }
  };

  const handleClear = () => {
    setTimeDraft(getCurrentTimeValue());
    onChange?.(undefined);
    setOpen(false);
  };

  const disabledDays = getDisabledDays(disabled, min, max);

  const selectedDay = value ? format(value, "yyyy-MM-dd") : null;

  const minTime =
    min && selectedDay === format(min, "yyyy-MM-dd")
      ? format(min, "HH:mm")
      : undefined;

  const maxTime =
    max && selectedDay === format(max, "yyyy-MM-dd")
      ? format(max, "HH:mm")
      : undefined;

  return (
    <div className="flex min-w-0 items-center gap-1">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          id={id}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          render={
            <Button
              variant="outline"
              size={size}
              className={cn(
                "min-w-0 flex-1 justify-start text-left font-normal",
                !value && "text-muted-foreground",
                className,
              )}
            />
          }
        >
          <CalendarIcon data-icon="inline-start" />
          <span className="truncate">
            {value ? format(value, "PPP HH:mm", { locale }) : placeholder}
          </span>
        </PopoverTrigger>
        <PopoverContent
          className="max-h-(--available-height) w-auto max-w-(--available-width) overflow-auto overscroll-contain p-0"
          align="start"
        >
          <Calendar
            mode="single"
            selected={value}
            onSelect={handleDateSelect}
            autoFocus
            disabled={disabledDays}
            locale={locale}
          />
          <div className="flex flex-col gap-2 border-t p-3">
            <Label htmlFor={timeId} className="text-xs text-muted-foreground">
              {timeLabel}
            </Label>
            <Input
              id={timeId}
              type="time"
              value={timeValue}
              onChange={handleTimeChange}
              className="w-full"
              min={minTime}
              max={maxTime}
              step={minuteStep * 60}
              required={required}
            />
          </div>
        </PopoverContent>
      </Popover>
      {value && !required && (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={clearLabel}
          onClick={handleClear}
        >
          <X />
        </Button>
      )}
    </div>
  );
}
