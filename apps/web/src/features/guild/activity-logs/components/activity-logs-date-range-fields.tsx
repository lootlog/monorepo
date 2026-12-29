import { useId } from "react";
import { DateTimePicker } from "@lootlog/ui/components/date-time-picker";
import { Label } from "@lootlog/ui/components/label";
import { Button } from "@lootlog/ui/components/button";
import { startOfDay } from "@/utils/date/calendar-days";
import { useTranslation } from "react-i18next";
import type { useActivityLogsFilterModel } from "./use-activity-logs-filter-model";

type ActivityLogsDateRangeFieldsProps = Pick<
  ReturnType<typeof useActivityLogsFilterModel>,
  | "presets"
  | "activePreset"
  | "filters"
  | "updateFilters"
  | "startDateValue"
  | "endDateValue"
  | "isStartDateDisabled"
  | "isEndDateDisabled"
> & {
  labelClassName?: string;
};

export const ActivityLogsDateRangeFields = ({
  presets,
  activePreset,
  filters,
  updateFilters,
  startDateValue,
  endDateValue,
  isStartDateDisabled,
  isEndDateDisabled,
  labelClassName,
}: ActivityLogsDateRangeFieldsProps) => {
  const { t } = useTranslation();
  const startId = useId();
  const endId = useId();

  return (
    <>
      <div className="grid grid-cols-3 gap-1">
        {presets.map((preset) => {
          const { label, start, end } = preset;
          const active = activePreset === preset;

          return (
            <Button
              key={label}
              type="button"
              size="sm"
              variant="chip"
              data-active={active || undefined}
              aria-pressed={active}
              onClick={() =>
                updateFilters({
                  startDate: active ? "" : start.toISOString(),
                  endDate: active ? "" : (end?.toISOString() ?? ""),
                })
              }
            >
              {label}
            </Button>
          );
        })}
      </div>
      <div className="space-y-2">
        <Label htmlFor={startId} className={labelClassName}>
          {t("activityLogs.filters.startDate")}
        </Label>
        <DateTimePicker
          id={startId}
          value={startDateValue}
          onChange={(date) => {
            const shouldClearEndDate =
              date &&
              endDateValue &&
              startOfDay(endDateValue) < startOfDay(date);

            updateFilters({
              startDate: date?.toISOString() ?? "",
              endDate: shouldClearEndDate ? "" : filters.endDate,
            });
          }}
          placeholder={t("activityLogs.filters.startDatePlaceholder")}
          timeLabel={t("common.dateTimePicker.time")}
          clearLabel={t("common.dateTimePicker.clear")}
          size="lg"
          className="w-full"
          disabled={isStartDateDisabled}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={endId} className={labelClassName}>
          {t("activityLogs.filters.endDate")}
        </Label>
        <DateTimePicker
          id={endId}
          value={endDateValue}
          onChange={(date) =>
            updateFilters({ endDate: date?.toISOString() ?? "" })
          }
          placeholder={t("activityLogs.filters.endDatePlaceholder")}
          timeLabel={t("common.dateTimePicker.time")}
          clearLabel={t("common.dateTimePicker.clear")}
          size="lg"
          className="w-full"
          disabled={isEndDateDisabled}
        />
      </div>
    </>
  );
};
