import { useId } from "react";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@lootlog/ui/components/toggle-group";
import { OVERLINE_CLASS } from "@lootlog/ui/lib/overline";

type ReferenceBuildChoiceProps = {
  label: string;
  value: string | undefined;
  options: ReadonlyArray<{ value: string; label: string }>;
  itemClassName?: string;
  onChange: (value: string) => void;
};

export function ReferenceBuildChoice({
  label,
  value,
  options,
  itemClassName,
  onChange,
}: ReferenceBuildChoiceProps) {
  const labelId = useId();

  return (
    <div className="flex flex-col gap-1.5">
      <span id={labelId} className={OVERLINE_CLASS}>
        {label}
      </span>
      <ToggleGroup
        aria-labelledby={labelId}
        variant="outline"
        size="sm"
        spacing={1.5}
        className="flex-wrap"
        value={value === undefined ? [] : [value]}
        onValueChange={([pressed]) => {
          if (pressed) onChange(pressed);
        }}
      >
        {options.map((option) => (
          <ToggleGroupItem
            key={option.value}
            value={option.value}
            className={itemClassName}
          >
            {option.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}
