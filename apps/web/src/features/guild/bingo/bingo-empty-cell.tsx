import { cn } from "cn";
import { Plus } from "lucide-react";
import { useTranslation } from "react-i18next";

type BingoEmptyCellProps = {
  readonly row: number;
  readonly col: number;
  readonly editable: boolean;
  readonly isSelected: boolean;
  readonly onSelect?: () => void;
};

export const BingoEmptyCell = ({
  row,
  col,
  editable,
  isSelected,
  onSelect,
}: BingoEmptyCellProps) => {
  const { t } = useTranslation();

  return (
    <button
      type="button"
      disabled={!onSelect}
      onClick={onSelect}
      className={cn(
        "focus-ring flex h-full w-full min-h-14 @min-[10rem]/cell:min-h-32 flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-border/70 bg-muted/20 p-1 text-center motion-safe:transition-colors @min-[10rem]/cell:p-3",
        onSelect && "cursor-pointer hover:border-primary/60 hover:bg-muted/40",
        isSelected && "border-primary bg-primary/5 ring-1 ring-primary",
      )}
    >
      {editable ? <Plus className="size-4 text-muted-foreground" /> : null}
      <span className="text-xs font-medium text-muted-foreground @max-[7rem]/cell:sr-only">
        {editable
          ? t("bingo.board.clickToConfigure")
          : t("bingo.board.emptyCell")}
      </span>
      <span className="text-xs text-muted-foreground">
        {t("bingo.board.coord", { row: row + 1, col: col + 1 })}
      </span>
    </button>
  );
};
