import { useId } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@lootlog/ui/components/select";
import { Label } from "@lootlog/ui/components/label";
import { cn } from "cn";

type ItemPropertyOption = {
  value: string;
  label: string;
  className?: string;
};

type ItemPropertySelectProps = {
  label: string;
  value: string;
  options: ReadonlyArray<ItemPropertyOption>;
  onChange: (value: string) => void;
  className?: string;
};

export function ItemPropertySelect({
  label,
  value,
  options,
  onChange,
  className,
}: ItemPropertySelectProps) {
  const id = useId();
  const selected = options.find((option) => option.value === value);

  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>
      <Select
        value={value}
        items={options}
        onValueChange={(next) => {
          const option = options.find((candidate) => candidate.value === next);

          if (option) onChange(option.value);
        }}
      >
        <SelectTrigger
          size="sm"
          id={id}
          className={cn("w-full", selected?.className)}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map(
            ({
              value: optionValue,
              label: optionLabel,
              className: optionClassName,
            }) => (
              <SelectItem
                key={optionValue}
                value={optionValue}
                className={optionClassName}
              >
                {optionLabel}
              </SelectItem>
            ),
          )}
        </SelectContent>
      </Select>
    </div>
  );
}
