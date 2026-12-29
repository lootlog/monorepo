import { cn } from "cn";

type BattleStatBarProps = {
  friendly: boolean;
  relative: number;
  className?: string;
};

export function BattleStatBar({
  friendly,
  relative,
  className,
}: BattleStatBarProps) {
  return (
    <span
      aria-hidden
      className={cn(
        "block h-0.5 overflow-hidden rounded-full bg-muted",
        className,
      )}
    >
      <span
        className={cn(
          "block h-full rounded-full",
          friendly
            ? "bg-[var(--battle-friendly,var(--signal-ready))]"
            : "bg-[var(--battle-enemy,var(--destructive))]",
        )}
        style={{ width: `${relative * 100}%` }}
      />
    </span>
  );
}
