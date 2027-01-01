import { clamp } from "es-toolkit";
import { cn } from "cn";
import { useState, type FC } from "react";
import { getFixedT } from "@/i18n/translation";
import { Input } from "@/components/ui/input";
import { toolbarStripLightDividerClassName } from "@/components/ui/toolbar-strip";

const t = getFixedT("common");

export type LevelRange = {
  minLvl: number;
  maxLvl: number;
};

type LevelRangeFilterProps = {
  value: LevelRange;
  min: number;
  max: number;
  onChange: (value: LevelRange) => void;
};

export const LevelRangeFilter: FC<LevelRangeFilterProps> = ({
  value,
  min,
  max,
  onChange,
}) => {
  const [draft, setDraft] = useState<{
    field: keyof LevelRange;
    text: string;
    range: LevelRange;
  }>();

  const commit = (field: keyof LevelRange, bound: number) => {
    onChange(
      field === "minLvl"
        ? { minLvl: bound, maxLvl: Math.max(bound, value.maxLvl) }
        : { minLvl: Math.min(bound, value.minLvl), maxLvl: bound },
    );
  };

  const fields = [
    { field: "minLvl", label: t("filters.minLevel") },
    { field: "maxLvl", label: t("filters.maxLevel") },
  ] as const;

  return fields.map(({ field, label }) => (
    <Input
      key={field}
      aria-label={label}
      value={
        draft?.range === value && draft.field === field
          ? draft.text
          : value[field].toString()
      }
      onChange={({ currentTarget: input }) => {
        const bound = clamp(input.valueAsNumber, min, max);

        const crossed =
          field === "minLvl" ? bound > value.maxLvl : bound < value.minLvl;

        if (input.value === "" || (crossed && input.matches(":focus"))) {
          setDraft({ field, text: input.value, range: value });

          return;
        }

        setDraft(undefined);
        commit(field, bound);
      }}
      onBlur={() => {
        if (
          draft?.range === value &&
          draft.field === field &&
          draft.text !== ""
        ) {
          commit(field, clamp(Number(draft.text), min, max));
        }

        setDraft(undefined);
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
      }}
      className={cn(
        toolbarStripLightDividerClassName,
        "ll:w-8 ll:mobile:w-11 ll:shrink-0 input-no-spinner ll:px-0.5 ll:text-center",
      )}
      min={min}
      max={max}
      type="number"
      inputMode="numeric"
      variant="borderless"
    />
  ));
};
