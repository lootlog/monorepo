import { useId } from "react";
import { Field, FieldLabel } from "@lootlog/ui/components/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@lootlog/ui/components/select";
import { cn } from "cn";
import { t } from "@/i18n/messages";

export function ReforgeSelect({
  itemLevel,
  reforges,
  value,
  onChange,
  label = t("reforge.label"),
  compact = false,
}: {
  itemLevel: number;
  reforges: number;
  value: number;
  onChange: (value: number) => void;
  label?: string;
  compact?: boolean;
}) {
  const id = useId();

  const options = Array.from({ length: reforges + 1 }, (_, count) => ({
    value: String(count),
    label: t("common.levelShort", { level: itemLevel + count }),
  }));

  return (
    <Field>
      <FieldLabel htmlFor={id} className={cn(compact && "sr-only")}>
        {label}
      </FieldLabel>
      <Select
        value={String(value)}
        onValueChange={(next) => onChange(Number(next))}
        items={options}
      >
        <SelectTrigger
          id={id}
          size={compact ? "sm" : "default"}
          className="w-full"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map(({ value: option, label: optionLabel }) => (
            <SelectItem key={option} value={option}>
              {optionLabel}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}
