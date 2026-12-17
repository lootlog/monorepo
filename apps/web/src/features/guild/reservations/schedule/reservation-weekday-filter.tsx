import { Button } from "@lootlog/ui/components/button";
import { upperFirst } from "es-toolkit";
import { useTranslation } from "react-i18next";
import { formatIsoWeekday } from "@/components/common/kill-analytics/format-statistics-date";

import { week } from "./use-reservation-search-filters";

const weekend = [6, 7];

type ReservationWeekdayFilterProps = {
  value: number[];
  onChange: (days: number[]) => void;
};

export function ReservationWeekdayFilter({
  value,
  onChange,
}: ReservationWeekdayFilterProps) {
  const { t } = useTranslation();

  const isWeekend =
    value.length === weekend.length &&
    weekend.every((day) => value.includes(day));

  const toggle = (day: number) => {
    const next = value.includes(day)
      ? value.filter((selected) => selected !== day)
      : [...value, day];

    onChange(next.length === week.length ? [] : next);
  };

  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-medium">
        {t("reservations.schedule.nearestFreeSlot.weekdays")}
      </legend>
      <div className="mb-1.5 grid grid-cols-2 gap-1.5">
        <Button
          type="button"
          size="sm"
          variant={value.length === 0 ? "default" : "outline"}
          aria-pressed={value.length === 0}
          onClick={() => onChange([])}
        >
          {t("reservations.schedule.nearestFreeSlot.anyDay")}
        </Button>
        <Button
          type="button"
          size="sm"
          variant={isWeekend ? "default" : "outline"}
          aria-pressed={isWeekend}
          onClick={() => onChange(weekend)}
        >
          {t("reservations.schedule.nearestFreeSlot.weekend")}
        </Button>
      </div>
      <div className="grid grid-cols-7 gap-1">
        {week.map((day) => (
          <Button
            type="button"
            key={day}
            size="sm"
            className="px-0 text-xs"
            variant={value.includes(day) ? "default" : "outline"}
            aria-label={upperFirst(formatIsoWeekday(day))}
            aria-pressed={value.includes(day)}
            onClick={() => toggle(day)}
          >
            {t(`reservations.schedule.nearestFreeSlot.dayShort.${day}`)}
          </Button>
        ))}
      </div>
    </fieldset>
  );
}
