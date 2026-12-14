import type { ReactNode } from "react";
import { cn } from "cn";

type ChoiceCardProps = {
  name: string;
  value: string;
  checked: boolean;
  onChange: () => void;
  className?: string;
  children: ReactNode;
};

export function ChoiceCard({
  name,
  value,
  checked,
  onChange,
  className,
  children,
}: ChoiceCardProps) {
  return (
    <label
      className={cn(
        "relative flex cursor-pointer flex-col gap-2 rounded-lg border p-3 transition-[background-color,border-color,box-shadow] duration-200 has-focus-visible:ring-2 has-focus-visible:ring-ring motion-reduce:transition-none",
        checked
          ? "border-[color-mix(in_oklab,var(--item-rarity)_70%,transparent)] bg-[color-mix(in_oklab,var(--item-rarity)_10%,transparent)]"
          : "border-border/60 hover:border-border hover:bg-accent/30",
        className,
      )}
    >
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        onChange={onChange}
        className="sr-only"
      />
      {children}
    </label>
  );
}
