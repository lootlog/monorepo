import type { ThemePreview } from "@/themes/theme-preview";
import { cn } from "cn";
import {
  WORKSPACE_LIST_TITLE_CLASS,
  WORKSPACE_LIST_META_CLASS,
} from "@lootlog/ui/lib/list-tile";
import { Check, Link2 } from "lucide-react";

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
        className="relative block h-10 w-14 shrink-0 @min-[23rem]/theme:w-18 overflow-hidden rounded-md border border-border bg-cover bg-center bg-no-repeat @min-[26rem]/theme:w-20"
        style={{
          backgroundColor: preview.color,
          backgroundImage: preview.image
            ? `url("${preview.image}")`
            : undefined,
        }}
      />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="flex min-w-0 items-center gap-1.5">
          <span
            className={cn(
              WORKSPACE_LIST_TITLE_CLASS,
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
            WORKSPACE_LIST_META_CLASS,
            "flex items-center gap-1 wrap-anywhere",
            isActive && activeLabel ? "font-medium text-primary" : undefined,
          )}
        >
          {isActive && activeLabel && (
            <Check aria-hidden className="size-3.5 shrink-0" />
          )}
          {isActive && activeLabel ? activeLabel : description}
        </span>
      </span>
      <span
        aria-hidden
        className="hidden shrink-0 items-center gap-1 @min-[29rem]/theme:flex"
      >
        {preview.colors.map((color, index) => (
          <span
            key={PALETTE_SLOTS[index]}
            className="size-4 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.16)]"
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
