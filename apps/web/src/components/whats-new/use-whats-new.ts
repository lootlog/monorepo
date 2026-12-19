import { groupChangelogByWeek } from "@lootlog/changelog/changelog";
import { CHANGELOG } from "@lootlog/changelog/entries";
import { useChangelogUnread } from "@lootlog/ui/hooks/use-changelog-unread";

const SEEN_KEY = "lootlog:whats-new:seen";

const WEEKS = groupChangelogByWeek(CHANGELOG);

export const useWhatsNew = () => ({
  weeks: WEEKS,
  ...useChangelogUnread(SEEN_KEY, CHANGELOG),
});
