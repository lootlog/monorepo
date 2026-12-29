import type { GuildMembersByUserId } from "@/store/online-character-owners.store";
import { range } from "es-toolkit";
import { type FC, useRef, useState } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { OnlinePlayersAccountListEntry } from "@/features/online-players/components/online-players-account-list-entry";
import { OnlinePlayersPopups } from "@/features/online-players/components/online-players-popups";
import type { OnlinePlayerAccountEntry } from "@/features/online-players/online-players-list.helpers";
import { useRowWindow } from "@/hooks/ui/use-row-window";

const ESTIMATED_ROW_HEIGHT_PX = 36;

const observeRowHeight = (
  row: HTMLElement,
  onChange: (height: number) => void,
) => {
  const resizeObserver = new ResizeObserver(([size]) => {
    const height = size?.borderBoxSize[0]?.blockSize;

    if (height) onChange(height);
  });

  resizeObserver.observe(row);

  return () => resizeObserver.disconnect();
};

type OnlinePlayersAccountListProps = {
  entries: readonly OnlinePlayerAccountEntry[];
  guildMembers: GuildMembersByUserId | undefined;
};

export const OnlinePlayersAccountList: FC<OnlinePlayersAccountListProps> = ({
  entries,
  guildMembers,
}) => {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [rowHeight, setRowHeight] = useState(ESTIMATED_ROW_HEIGHT_PX);
  const [lastUsedRowKey, setLastUsedRowKey] = useState<string | null>(null);

  const rowKeys = entries.map(
    ({ presence }) =>
      `${presence.player?.accountId}-${presence.player?.characterId}`,
  );

  const rowCount = entries.length;

  const { endIndex, startIndex } = useRowWindow({
    anchorKeys: rowKeys,
    rowCount,
    rowHeight,
    viewportRef,
  });

  const measureFirstRow = (row: HTMLLIElement | null) =>
    row ? observeRowHeight(row, setRowHeight) : undefined;

  const lastUsedIndex =
    lastUsedRowKey === null ? -1 : rowKeys.indexOf(lastUsedRowKey);

  const keptIndexes =
    lastUsedIndex === -1
      ? []
      : range(
          Math.max(0, lastUsedIndex - 1),
          Math.min(rowCount, lastUsedIndex + 2),
        );

  const mountedIndexes = [
    ...keptIndexes.filter((index) => index < startIndex),
    ...range(startIndex, endIndex),
    ...keptIndexes.filter((index) => index >= endIndex),
  ];

  return (
    <ScrollArea ref={viewportRef} className="ll:h-full ll:w-full">
      <OnlinePlayersPopups>
        <ul
          className="ll:relative ll:m-0 ll:w-full ll:list-none ll:p-0 ll:[overflow-anchor:none]"
          style={{ height: rowCount * rowHeight }}
        >
          {mountedIndexes.map((index) => {
            const entry = entries[index];
            const rowKey = rowKeys[index];

            if (!entry || rowKey === undefined) return null;

            const keepMounted = () => setLastUsedRowKey(rowKey);

            return (
              <li
                key={rowKey}
                ref={index === startIndex ? measureFirstRow : undefined}
                aria-posinset={index + 1}
                aria-setsize={rowCount}
                className="ll:absolute ll:left-0 ll:w-full"
                style={{ top: index * rowHeight }}
                onFocus={keepMounted}
                onPointerDown={keepMounted}
              >
                <OnlinePlayersAccountListEntry
                  presence={entry.presence}
                  guildMember={guildMembers?.[entry.discordId]}
                />
              </li>
            );
          })}
        </ul>
      </OnlinePlayersPopups>
    </ScrollArea>
  );
};
