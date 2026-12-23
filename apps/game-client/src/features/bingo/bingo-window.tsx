import {
  getGetBingoBoardQueryOptions,
  getListBingoBoardsQueryOptions,
  type BingoBoardSummaryResponseDto,
} from "@lootlog/client/main";
import { EmptyState } from "@/components/empty-state";
import { AsyncContent } from "@/components/async-content";
import { DraggableWindow } from "@/components/draggable-window/draggable-window";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useSelectedLootlogGuildId } from "@/hooks/use-selected-lootlog-guild";
import { useWindowsStore } from "@/store/windows.store";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { getFixedT } from "@/i18n/translation";
import { BingoBoardSummary } from "./components/bingo-board-summary";
import { BingoBoardTabs } from "./components/bingo-board-tabs";
import { BingoCompactGrid } from "./components/bingo-compact-grid";
import { useBingoSocket } from "./hooks/use-bingo-socket";

const t = getFixedT("bingo");

const pickActiveBoard = (
  boards: ReadonlyArray<BingoBoardSummaryResponseDto>,
  selectedBoardId: string | null,
): BingoBoardSummaryResponseDto | null =>
  boards.find((board) => board.id === selectedBoardId) ??
  boards.find((board) => board.status === "ACTIVE") ??
  boards[0] ??
  null;

type BingoWindowProps = {
  readonly isOpen: boolean;
};

export const BingoWindow = ({ isOpen }: BingoWindowProps) => {
  const setOpen = useWindowsStore((state) => state.setOpen);
  const guildId = useSelectedLootlogGuildId();
  const [selectedBoardId, setSelectedBoardId] = useState<string | null>(null);

  const listQuery = useQuery({
    ...getListBingoBoardsQueryOptions({ guildId: guildId ?? "" }),
    enabled: Boolean(guildId),
  });

  const boards = listQuery.data?.items ?? [];
  const activeBoard = pickActiveBoard(boards, selectedBoardId);

  useBingoSocket(guildId, activeBoard?.id);

  const detailQuery = useQuery({
    ...getGetBingoBoardQueryOptions({
      guildId: guildId ?? "",
      boardId: activeBoard?.id ?? "",
    }),
    enabled: Boolean(guildId && activeBoard?.id),
  });

  const detail = detailQuery.data ?? null;

  const emptyMessage = !guildId
    ? t("empty.noGuild")
    : boards.length === 0
      ? t("empty.noBoards")
      : null;

  return (
    <DraggableWindow
      isOpen={isOpen}
      id="bingo"
      title={t("window.title")}
      onClose={() => setOpen("bingo", false)}
      resizable
      minWidth={320}
      minHeight={260}
    >
      <AsyncContent
        error={listQuery.data ? null : listQuery.error}
        errorLabel={t("states.loadError")}
        isLoading={Boolean(guildId) && listQuery.isPending}
        loadingLabel={t("states.loading")}
        onRetry={() => void listQuery.refetch()}
        retryLabel={t("actions.retry", { ns: "common" })}
      >
        {emptyMessage ? (
          <EmptyState description={emptyMessage} />
        ) : (
          <ScrollArea className="ll:h-full ll:pr-1">
            <div className="ll:space-y-2 ll:p-1">
              {boards.length > 1 ? (
                <BingoBoardTabs
                  boards={boards}
                  activeBoardId={activeBoard?.id}
                  onSelect={setSelectedBoardId}
                />
              ) : null}

              <AsyncContent
                error={detail ? null : detailQuery.error}
                errorLabel={t("states.loadError")}
                isLoading={detailQuery.isPending}
                loadingLabel={t("states.loading")}
                onRetry={() => void detailQuery.refetch()}
                retryLabel={t("actions.retry", { ns: "common" })}
              >
                {detail ? (
                  <>
                    <BingoBoardSummary detail={detail} />
                    <BingoCompactGrid detail={detail} />
                  </>
                ) : null}
              </AsyncContent>
            </div>
          </ScrollArea>
        )}
      </AsyncContent>
    </DraggableWindow>
  );
};
