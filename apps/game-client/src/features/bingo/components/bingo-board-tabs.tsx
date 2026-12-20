import type { BingoBoardSummaryResponseDto } from "@lootlog/client/main";
import { cn } from "cn";

type BingoBoardTabsProps = {
  readonly boards: ReadonlyArray<BingoBoardSummaryResponseDto>;
  readonly activeBoardId: string | undefined;
  readonly onSelect: (boardId: string) => void;
};

export const BingoBoardTabs = ({
  boards,
  activeBoardId,
  onSelect,
}: BingoBoardTabsProps) => (
  <div className="ll:flex ll:flex-wrap ll:gap-1">
    {boards.map((board) => (
      <button
        key={board.id}
        type="button"
        onClick={() => onSelect(board.id)}
        className={cn(
          "ll:cursor-pointer ll:rounded ll:border ll:px-2 ll:py-0.5 ll:text-[10px]",
          board.id === activeBoardId
            ? "ll:border-sky-400/70 ll:bg-sky-500/20 ll:text-white"
            : "ll:border-white/15 ll:bg-black/30 ll:text-white/70",
        )}
      >
        {board.name}
      </button>
    ))}
  </div>
);
