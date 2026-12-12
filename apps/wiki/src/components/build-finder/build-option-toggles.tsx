import {
  ToggleGroup,
  ToggleGroupItem,
} from "@lootlog/ui/components/toggle-group";

type BuildOptionTogglesProps<Value extends string> = {
  label: string;
  options: readonly Value[];
  optionLabel: (option: Value) => string;
  value: readonly Value[];
  onChange: (value: Value[]) => void;
  disabled: boolean;
};

export function BuildOptionToggles<Value extends string>({
  label,
  options,
  optionLabel,
  value,
  onChange,
  disabled,
}: BuildOptionTogglesProps<Value>) {
  return (
    <ToggleGroup
      aria-label={label}
      multiple
      variant="outline"
      size="sm"
      spacing={1.5}
      className="flex-wrap"
      disabled={disabled}
      value={[...value]}
      onValueChange={(next) =>
        onChange(options.filter((option) => next.includes(option)))
      }
    >
      {options.map((option) => (
        <ToggleGroupItem key={option} value={option}>
          {optionLabel(option)}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
