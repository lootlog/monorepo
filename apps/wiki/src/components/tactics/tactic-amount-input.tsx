import { useState } from "react";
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
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <Input
      type="number"
      size="sm"
      inputMode="numeric"
      min={0}
      max={max}
      value={draft ?? value}
      aria-label={label}
      className="w-20 tabular-nums"
      onChange={(event) => {
        const text = event.target.value;
        const next = Number(text);

        setDraft(text);

        if (text !== "" && Number.isFinite(next)) {
          onChange(Math.min(max, Math.max(0, Math.round(next))));
        }
      }}
      onBlur={() => setDraft(null)}
    />
  );
}
