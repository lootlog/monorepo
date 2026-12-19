import { groupChangelogByWeek } from "@lootlog/changelog/changelog";
import { CHANGELOG } from "@lootlog/changelog/entries";
import { useChangelogUnread } from "@lootlog/ui/hooks/use-changelog-unread";
import { storageKey } from "@/lib/storage-key";

const SEEN_KEY = storageKey("ll:whats-new-seen");

const WEEKS = groupChangelogByWeek(CHANGELOG);

const GAME_CLIENT_CHANGES = CHANGELOG.filter((item) =>
  item.surfaces.includes("game-client"),
);

export const useWhatsNew = () => ({
  weeks: WEEKS,
  ...useChangelogUnread(SEEN_KEY, GAME_CLIENT_CHANGES),
});
