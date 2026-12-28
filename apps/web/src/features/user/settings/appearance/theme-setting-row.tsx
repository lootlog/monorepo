import {
  LIST_TILE_INSET_CLASS,
  LIST_TILE_RULE_CLASS,
} from "@lootlog/ui/lib/list-tile";
import { Button } from "@lootlog/ui/components/button";
import { cn } from "cn";
import { RotateCcw } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

type ThemeSettingRowProps = {
  label: string;
  labelId?: string;
  description?: string;
  children: ReactNode;
  onReset?: () => void;
};

export const ThemeSettingRow = ({
  label,
  labelId,
  description,
  children,
  onReset,
}: ThemeSettingRowProps) => {
  const { t } = useTranslation();

  return (
    <li
      data-list-tile
      className={cn(
        "flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5",
        LIST_TILE_RULE_CLASS,
        LIST_TILE_INSET_CLASS,
      )}
    >
      <span className="flex min-w-24 flex-1 flex-col gap-0.5 wrap-anywhere">
        <span id={labelId} className="text-sm font-medium">
          {label}
        </span>
        {description && (
          <span className="text-xs leading-4 text-muted-foreground">
            {description}
          </span>
        )}
      </span>
      <span className="ml-auto flex items-center gap-1">
        {children}
        <Button
          className={cn(!onReset && "invisible")}
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={t("settings.appearance.editor.resetLabel", {
            name: label,
          })}
          onClick={onReset}
        >
          <RotateCcw className="size-4" />
        </Button>
      </span>
    </li>
  );
};
