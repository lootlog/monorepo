import { useThemeReactions } from "@/themes/use-theme-reactions";
import { groupBy } from "es-toolkit";
import { useGetCurrentUserGuilds } from "@lootlog/client/main";
import { useTranslation } from "react-i18next";
import { cn } from "cn";
import {
  LIST_GROUP_HEADING_CLASS,
  LIST_TILE_INSET_CLASS,
} from "@lootlog/ui/lib/list-tile";
import { AnimatedLiveFeedRow } from "./animated-live-feed-row";
import { FEED_WINDOW_MS, type FeedGroup } from "./live-feed-state";

const TIME_SECTIONS = [
  { key: "recent", maxAgeMs: 15 * 60_000 },
  { key: "hour", maxAgeMs: 60 * 60_000 },
  { key: "earlier", maxAgeMs: FEED_WINDOW_MS },
] as const;

const sectionOf = (group: FeedGroup, now: number) => {
  const age = now - Date.parse(group.occurredAt);

  return TIME_SECTIONS.find(({ maxAgeMs }) => age < maxAgeMs)?.key ?? "earlier";
};

type Props = {
  titleId: string;
  groups: FeedGroup[];
  animatedKeys: string[];
  now: number;
};

export function LiveFeedSections({
  titleId,
  groups,
  animatedKeys,
  now,
}: Props) {
  const { t } = useTranslation();

  const { data: guilds } = useGetCurrentUserGuilds({
    query: { enabled: false },
  });

  const guildIcons = new Map(guilds?.map(({ id, icon }) => [id, icon]));
  const sections = groupBy(groups, (group) => sectionOf(group, now));
  const animated = new Set(animatedKeys);
  const { arrivalLimit, recentOnly } = useThemeReactions();

  return TIME_SECTIONS.map(({ key }) => {
    const sectionGroups = sections[key];

    if (!sectionGroups) return null;

    return (
      <section key={key} aria-labelledby={`${titleId}-${key}`}>
        <h3
          id={`${titleId}-${key}`}
          className={cn(LIST_GROUP_HEADING_CLASS, LIST_TILE_INSET_CLASS)}
        >
          {t(`statistics.feedSection.${key}`)}
        </h3>
        <ol>
          {sectionGroups.map((group, index) => (
            <AnimatedLiveFeedRow
              key={group.key}
              animateEntry={
                index < arrivalLimit &&
                (!recentOnly || key === "recent") &&
                animated.has(group.key)
              }
              group={group}
              guildIcons={guildIcons}
              now={now}
            />
          ))}
        </ol>
      </section>
    );
  });
}
