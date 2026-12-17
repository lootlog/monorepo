import { cn } from "cn";
import { Check, type LucideIcon } from "lucide-react";
import { FILTER_PILL_CLASS } from "@lootlog/ui/lib/filter-pill";
import { toggleVariants } from "@lootlog/ui/lib/toggle-variants";

type QuickFilterPillProps = {
  label: string;
  icon?: LucideIcon;
  isApplied: boolean;
  onToggle?: () => void;
  className?: string;
};

export function QuickFilterPill({
  label,
  icon: Icon,
  isApplied,
  onToggle,
  className,
}: QuickFilterPillProps) {
  const classes = cn(
    toggleVariants({ variant: "outline", size: "sm" }),
    "min-w-0",
    onToggle && "cursor-pointer",
    FILTER_PILL_CLASS,
    Icon &&
      "border-transparent bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground",
    className,
  );

  const SymbolIcon = Icon && isApplied ? Check : Icon;

  const content = (
    <>
      {SymbolIcon && <SymbolIcon aria-hidden="true" data-icon="inline-start" />}
      <span className="truncate">{label}</span>
    </>
  );

  if (!onToggle) return <span className={classes}>{content}</span>;

  return (
    <button
      type="button"
      aria-pressed={isApplied}
      title={label}
      onClick={onToggle}
      className={classes}
    >
      {content}
    </button>
  );
}
