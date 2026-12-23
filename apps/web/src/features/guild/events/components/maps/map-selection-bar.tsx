import { Button } from "@lootlog/ui/components/button";
import { LIST_TILE_INSET_CLASS } from "@lootlog/ui/lib/list-tile";
import { cn } from "cn";
import { UserMinus, UserPlus, X } from "lucide-react";
import { useTranslation } from "react-i18next";

type MapSelectionBarProps = {
  selectedCount: number;
  joinableCount: number;
  leavableCount: number;
  joinDisabled: boolean;
  pendingAction: "assign" | "unassign" | null;
  onJoin: () => void;
  onLeave: () => void;
  onClear: () => void;
};

export function MapSelectionBar({
  selectedCount,
  joinableCount,
  leavableCount,
  joinDisabled,
  pendingAction,
  onJoin,
  onLeave,
  onClear,
}: MapSelectionBarProps) {
  const { t } = useTranslation();

  if (selectedCount === 0) return null;

  return (
    <div
      className={cn(
        "sticky bottom-0 z-10 flex flex-wrap items-center gap-2 border-t border-border bg-background py-2",
        LIST_TILE_INSET_CLASS,
      )}
    >
      <span aria-live="polite" className="mr-auto text-sm tabular-nums">
        {t("events.maps.selection.count", { count: selectedCount })}
      </span>
      {joinableCount > 0 && (
        <Button
          size="sm"
          icon={<UserPlus />}
          loading={pendingAction === "assign"}
          disabled={joinDisabled || pendingAction !== null}
          onClick={onJoin}
        >
          {t("events.maps.selection.join", { count: joinableCount })}
        </Button>
      )}
      {leavableCount > 0 && (
        <Button
          size="sm"
          variant="outline"
          icon={<UserMinus />}
          loading={pendingAction === "unassign"}
          disabled={pendingAction !== null}
          onClick={onLeave}
        >
          {t("events.maps.selection.leave", { count: leavableCount })}
        </Button>
      )}
      <Button
        size="icon-sm"
        variant="ghost"
        aria-label={t("events.maps.selection.clear")}
        disabled={pendingAction !== null}
        onClick={onClear}
      >
        <X />
      </Button>
    </div>
  );
}
