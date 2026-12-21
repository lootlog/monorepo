import {
  groupChangelogByWeek,
  type ChangelogItem,
} from "@lootlog/changelog/changelog";
import { useChangelogUnread } from "@lootlog/ui/hooks/use-changelog-unread";
import { useQuery } from "@tanstack/react-query";
import { storageKey } from "@/lib/storage-key";
import { changelogFeedQueryOptions } from "./whats-new-feed";

const SEEN_KEY = storageKey("ll:whats-new-seen");

const NO_CHANGES: ChangelogItem[] = [];

export const useWhatsNew = () => {
  const feed = useQuery(changelogFeedQueryOptions);
  const changes = feed.data ?? NO_CHANGES;

  const gameClientChanges = changes.filter((item) =>
    item.surfaces.includes("game-client"),
  );

  return {
    weeks: groupChangelogByWeek(changes),
    hasFailed: feed.isError,
    retry: () => void feed.refetch(),
    ...useChangelogUnread(SEEN_KEY, gameClientChanges),
  };
};
