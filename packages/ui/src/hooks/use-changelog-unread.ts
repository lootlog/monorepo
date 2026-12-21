import {
  getUnreadIds,
  markSeen,
  type ChangelogItem,
} from "@lootlog/changelog/changelog";
import { useLocalStorage } from "@lootlog/ui/hooks/use-local-storage";
import { Schema } from "effect";
import { useEffect } from "react";

const SeenIds = Schema.NullOr(Schema.mutable(Schema.Array(Schema.String)));

export const useChangelogUnread = (
  storageKey: string,
  changes: readonly ChangelogItem[],
) => {
  const [seenIds, setSeenIds] = useLocalStorage<string[] | null>(
    storageKey,
    null,
    SeenIds,
  );

  const unreadIds = getUnreadIds(changes, seenIds);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- records the first-visit baseline in local storage so entries shipped before it never count as unread
  useEffect(() => {
    if (seenIds === null && changes.length > 0)
      setSeenIds((stored) => markSeen(changes, stored));
  }, [seenIds, setSeenIds, changes]);

  return {
    unreadIds,
    markAllSeen: () => {
      if (unreadIds.length > 0)
        setSeenIds((stored) => markSeen(changes, stored));
    },
  };
};
