import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectItem,
  SelectContent,
} from "@lootlog/ui/components/select";
import { Label } from "@lootlog/ui/components/label";
import { useId } from "react";

export function EventSelect<T extends string>({
  label,
  disabled,
  value,
  values,
  onChange,
  describe,
}: {
  label: string;
  disabled?: boolean;
  value: T;
  values: readonly T[];
  onChange: (value: T) => void;
  describe: (value: T) => string;
}) {
  const id = useId();

  const items = values.map((entry) => ({
    value: entry,
    label: describe(entry),
  }));

  return (
    <div className="grid min-w-0 content-start gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Select
        disabled={disabled}
        items={items}
        value={value}
        onValueChange={(next) => {
          if (next !== null) onChange(next);
        }}
      >
        <SelectTrigger className="w-full" id={id}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {items.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
