import type { ThemePreview } from "@/themes/theme-preview";
import { cn } from "cn";
import { Link2 } from "lucide-react";

const PALETTE_SLOTS = ["accent", "highlight", "background"] as const;

const SWATCH_RADIUS: Record<ThemePreview["radius"], string> = {
  sharp: "0px",
  soft: "3px",
  default: "6px",
  round: "9px",
  pill: "9999px",
};

type ThemeRowSummaryProps = {
  title: string;
  description: string;
  preview: ThemePreview;
  isActive: boolean | undefined;
  activeLabel: string | undefined;
  sharedLabel: string | undefined;
};

export const ThemeRowSummary = ({
  title,
  description,
  preview,
  isActive,
  activeLabel,
  sharedLabel,
}: ThemeRowSummaryProps) => {
  return (
    <>
      <span
        aria-hidden
        className="relative block aspect-[2/1] w-16 shrink-0 overflow-hidden rounded-md border border-border bg-cover bg-center bg-no-repeat @min-[26rem]/theme:w-24"
        style={{
          backgroundColor: preview.color,
          backgroundImage: preview.image
            ? `url("${preview.image}")`
            : undefined,
        }}
      />
      <span className="flex min-w-0 flex-1 flex-col gap-1 @min-[54rem]/theme:flex-initial">
        <span className="flex min-w-0 items-center gap-1.5">
          <span
            className={cn(
              "line-clamp-2 text-sm font-semibold wrap-anywhere",
              isActive && "text-primary",
            )}
          >
            {title}
          </span>
          {sharedLabel && (
            <Link2
              role="img"
              aria-label={sharedLabel}
              className="size-3.5 shrink-0 text-muted-foreground"
            />
          )}
        </span>
        <span
          className={cn(
            "truncate text-xs leading-tight",
            isActive && activeLabel
              ? "font-medium text-primary"
              : "text-muted-foreground",
          )}
        >
          {isActive && activeLabel ? activeLabel : description}
        </span>
      </span>
      <span
        aria-hidden
        className="mr-2 hidden shrink-0 items-center gap-1 @min-[32rem]/theme:flex @min-[54rem]/theme:mr-auto @min-[54rem]/theme:ml-2"
      >
        {preview.colors.map((color, index) => (
          <span
            key={PALETTE_SLOTS[index]}
            className="size-5 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.16)]"
            style={{
              backgroundColor: color,
              borderRadius: SWATCH_RADIUS[preview.radius],
            }}
          />
        ))}
      </span>
    </>
  );
};
