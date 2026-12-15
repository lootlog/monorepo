import type { UserEquipmentSetResponseDto } from "@lootlog/client/main";
import { Button } from "@lootlog/ui/components/button";
import { cn } from "cn";
import { useLoadSavedSet } from "@/hooks/use-load-saved-set";
import { t } from "@/i18n/messages";
import { decodeEquipmentSet } from "@lootlog/domain/equipment-set";
import { savedSetSummary } from "@/lib/saved-set-summary";
import { SavedSetMenu } from "./saved-set-menu";

type SavedSetRowProps = {
  saved: UserEquipmentSetResponseDto;
  isSelected: boolean;
  onSelect: () => void;
  onLoad: () => void;
  onDeleted: () => void;
};

export function SavedSetRow({
  saved,
  isSelected,
  onSelect,
  onLoad,
  onDeleted,
}: SavedSetRowProps) {
  const load = useLoadSavedSet();

  return (
    <li
      className={cn(
        "flex items-center gap-1 rounded-md py-1 pr-1 pl-1 transition-colors motion-reduce:transition-none",
        isSelected ? "bg-accent" : "hover:bg-accent/50",
      )}
    >
      <button
        type="button"
        aria-pressed={isSelected}
        onClick={onSelect}
        className="min-w-0 flex-1 cursor-pointer rounded-sm px-2 py-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="block truncate text-sm font-medium">{saved.name}</span>
        <span className="block truncate text-xs text-muted-foreground">
          {savedSetSummary(decodeEquipmentSet(saved.code))}
        </span>
      </button>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        aria-label={t("savedSets.loadNamed", { name: saved.name })}
        onClick={() => {
          load(saved);
          onLoad();
        }}
      >
        {t("savedSets.load")}
      </Button>
      <SavedSetMenu saved={saved} onDeleted={onDeleted} />
    </li>
  );
}
