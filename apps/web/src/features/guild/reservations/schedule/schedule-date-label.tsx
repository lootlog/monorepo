import { cn } from "cn";

type ScheduleDateLabelProps = {
  isCompact: boolean;
  label: string;
  shortCompactLabel: string;
  compactTitle: string | undefined;
};

export function ScheduleDateLabel({
  isCompact,
  label,
  shortCompactLabel,
  compactTitle,
}: ScheduleDateLabelProps) {
  return (
    <p
      aria-live="polite"
      className={cn(
        "text-sm font-semibold",
        isCompact
          ? "min-w-0 truncate text-center"
          : "ml-2 shrink-0 whitespace-nowrap text-base",
      )}
      title={compactTitle}
    >
      <span className={isCompact ? "max-[400px]:hidden" : undefined}>
        {label}
      </span>
      {isCompact && (
        <span className="hidden max-[400px]:inline">{shortCompactLabel}</span>
      )}
    </p>
  );
}
