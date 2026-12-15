import { Lock } from "lucide-react";
import { FILTER_PILL_CLASS } from "@lootlog/ui/lib/filter-pill";
import { toggleVariants } from "@lootlog/ui/lib/toggle-variants";
import type { CSSProperties, ReactNode } from "react";
import { cn } from "cn";
import { Hint } from "@/components/common/hint";
import { TruncatedText } from "@/components/truncated-text";

type FilterTileProps = {
  label: string;
  pressed: boolean;
  onPressedChange: (pressed: boolean) => void;
  icon?: ReactNode;
  className?: string;
  lockedLabel?: string;
  hint?: string;
  centered?: boolean;
  style?: CSSProperties;
};

export function FilterTile({
  label,
  pressed,
  onPressedChange,
  icon,
  className,
  lockedLabel,
  hint,
  centered = false,
  style,
}: FilterTileProps) {
  const isLocked = lockedLabel !== undefined;

  const tile = (
    <button
      type="button"
      aria-pressed={pressed}
      aria-label={hint}
      disabled={isLocked}
      onClick={() => onPressedChange(!pressed)}
      style={style}
      className={cn(
        toggleVariants({ variant: "outline", size: "sm" }),
        FILTER_PILL_CLASS,
        "group/tile max-w-full min-w-0 justify-start gap-1.5 px-2.5 text-left motion-reduce:transition-none",
        centered && "justify-center gap-1 px-0 text-center tabular-nums",
        "disabled:border-dashed disabled:opacity-100 disabled:text-muted-foreground/60",
        className,
      )}
    >
      {icon ? (
        <span className="flex size-4 shrink-0 items-center justify-center group-disabled/tile:opacity-50">
          {icon}
        </span>
      ) : null}
      {isLocked ? (
        <span className={cn("min-w-0 truncate", !centered && "flex-1")}>
          {label}
        </span>
      ) : (
        <TruncatedText label={label} className={cn(!centered && "flex-1")} />
      )}
      {isLocked && !centered ? (
        <span className="flex shrink-0 items-center gap-1 text-2xs font-normal">
          <Lock aria-hidden="true" className="size-3" />
          {lockedLabel}
        </span>
      ) : null}
    </button>
  );

  if (hint && !isLocked) return <Hint label={hint}>{tile}</Hint>;

  if (!isLocked) return tile;

  return (
    <Hint label={`${label} · ${lockedLabel}`}>
      <span className="flex min-w-0 cursor-not-allowed">{tile}</span>
    </Hint>
  );
}
