import {
  groupChangelogByWeek,
  type ChangelogItem,
} from "@lootlog/changelog/changelog";
import { useChangelogUnread } from "@lootlog/ui/hooks/use-changelog-unread";
import { useQuery } from "@tanstack/react-query";
import { useDelayedVisibility } from "@/hooks/ui/use-delayed-visibility";
import { storageKey } from "@/lib/storage-key";
import { changelogFeedQueryOptions } from "./whats-new-feed";

const SEEN_KEY = storageKey("ll:whats-new-seen");

const FETCH_AFTER_STARTUP_MS = 5000;

const NO_CHANGES: ChangelogItem[] = [];

export const useWhatsNew = ({ fetchNow = false } = {}) => {
  const startupSettled = useDelayedVisibility(true, FETCH_AFTER_STARTUP_MS);

  const feed = useQuery({
    ...changelogFeedQueryOptions,
    enabled: fetchNow || startupSettled,
  });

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
