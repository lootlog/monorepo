import { Input } from "@lootlog/ui/components/input";

type TacticAmountInputProps = {
  value: number;
  max: number;
  label: string;
  onChange: (value: number) => void;
};

export function TacticAmountInput({
  value,
  max,
  label,
  onChange,
}: TacticAmountInputProps) {
  return (
    <Input
      type="number"
      size="sm"
      inputMode="numeric"
      min={0}
      max={max}
      value={value}
      aria-label={label}
      className="w-20 tabular-nums"
      onChange={(event) => {
        const next = Number(event.target.value);

        if (Number.isFinite(next))
          onChange(Math.min(max, Math.max(0, Math.round(next))));
      }}
    />
  );
}
