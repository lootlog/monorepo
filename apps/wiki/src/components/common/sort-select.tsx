import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@lootlog/ui/components/select";
import { t } from "@/i18n/messages";

type SortSelectProps<Sort extends string> = {
  value: Sort;
  options: readonly Sort[];
  labelOf: (sort: Sort) => string;
  onChange: (sort: Sort) => void;
};

export function SortSelect<Sort extends string>({
  value,
  options,
  labelOf,
  onChange,
}: SortSelectProps<Sort>) {
  return (
    <Select
      value={value}
      onValueChange={(sort) => {
        if (sort !== null) onChange(sort);
      }}
      items={options.map((option) => ({
        value: option,
        label: labelOf(option),
      }))}
    >
      <SelectTrigger size="lg" className="w-44" aria-label={t("filters.sort")}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option} value={option}>
            {labelOf(option)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
