import { TOOLBAR_ICON_BUTTON } from "@/components/common/toolbar-button";
import { Button } from "@lootlog/ui/components/button";
import { RotateCcw } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

type StatsFilterActionsProps = {
  activeCount: number;
  onClear: () => void;
  children: ReactNode;
};

export function StatsFilterActions({
  activeCount,
  onClear,
  children,
}: StatsFilterActionsProps) {
  const { t } = useTranslation();
  const label = t("kills.filters.clear");

  return (
    <>
      {children}
      {activeCount > 0 && (
        <Button
          {...TOOLBAR_ICON_BUTTON}
          type="button"
          aria-label={label}
          title={label}
          onClick={onClear}
        >
          <RotateCcw aria-hidden="true" />
        </Button>
      )}
    </>
  );
}
