import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@lootlog/ui/components/select";

type TacticOption = { readonly value: string; readonly label: string };

type TacticSelectProps = {
  value: string;
  options: readonly TacticOption[];
  label: string;
  onChange: (value: string) => void;
  disabled?: boolean;
};

export function TacticSelect({
  value,
  options,
  label,
  onChange,
  disabled = false,
}: TacticSelectProps) {
  return (
    <Select
      value={value}
      onValueChange={(next) => {
        if (next !== null) onChange(next);
      }}
      items={options}
      disabled={disabled}
    >
      <SelectTrigger size="sm" aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="min-w-fit">
        {options.map((option) => (
          <SelectItem
            key={option.value}
            value={option.value}
            className="whitespace-nowrap"
          >
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
