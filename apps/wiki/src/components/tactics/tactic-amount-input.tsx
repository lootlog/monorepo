import { useState } from "react";
import { Input } from "@lootlog/ui/components/input";
import { clamp } from "es-toolkit";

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

  const commit = () => {
    const next = Number(draft);

    setDraft(null);

    if (draft !== null && draft !== "" && Number.isFinite(next)) {
      onChange(clamp(Math.round(next), 0, max));
    }
  };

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
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === "Enter") commit();

        if (event.key === "Escape") setDraft(null);
      }}
    />
  );
}
