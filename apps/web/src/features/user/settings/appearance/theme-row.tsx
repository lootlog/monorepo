import { ThemeRowSummary } from "./theme-row-summary";
import {
  getListTileLinkClassName,
  LIST_TILE_ACTIONS_CLASS,
  LIST_TILE_RULE_CLASS,
} from "@lootlog/ui/lib/list-tile";
import type { CustomThemeStyle } from "@lootlog/ui/themes/custom-theme";
import type { ThemePreview } from "@/themes/theme-preview";
import { cn } from "cn";
import { useState, type ReactNode } from "react";

type ThemeRowProps = {
  title: string;
  description: string;
  preview: ThemePreview;
  themeClass: string;
  themeStyle: CustomThemeStyle;
  isActive?: boolean;
  activeLabel?: string;
  sharedLabel?: string;
  onSelect?: () => void;
  alwaysThemed?: boolean;
  action?: ReactNode;
};

export const ThemeRow = ({
  title,
  description,
  preview,
  themeClass,
  themeStyle,
  isActive,
  activeLabel,
  sharedLabel,
  onSelect,
  alwaysThemed = false,
  action,
}: ThemeRowProps) => {
  const Content = onSelect ? "button" : "div";
  const [isPointedAt, setIsPointedAt] = useState(false);
  const [hasFocus, setHasFocus] = useState(false);
  const isThemed = alwaysThemed || isPointedAt || hasFocus;

  return (
    <li
      data-list-tile
      data-state={isActive ? "selected" : undefined}
      className={cn(
        "@container/theme flex items-center transition-colors motion-reduce:transition-none",
        LIST_TILE_RULE_CLASS,
        isThemed && [themeClass, "font-sans text-foreground"],
        isActive ? "bg-primary/10" : isThemed && "bg-background",
      )}
      style={isThemed ? themeStyle : undefined}
      onPointerEnter={(event) => setIsPointedAt(event.pointerType !== "touch")}
      onPointerLeave={() => setIsPointedAt(false)}
      onFocus={() => setHasFocus(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setHasFocus(false);
        }
      }}
    >
      <Content
        {...(onSelect && {
          type: "button" as const,
          "aria-pressed": isActive,
          onClick: onSelect,
        })}
        className={cn(
          getListTileLinkClassName(action !== undefined),
          onSelect &&
            "cursor-pointer text-left hover:bg-muted/40 focus-visible:bg-muted/40",
        )}
      >
        <ThemeRowSummary
          title={title}
          description={description}
          preview={preview}
          isActive={isActive}
          activeLabel={activeLabel}
          sharedLabel={sharedLabel}
        />
      </Content>
      {action && <div className={LIST_TILE_ACTIONS_CLASS}>{action}</div>}
    </li>
  );
};
