import type {
  HeroRunResponseDto,
  HeroSightingResponseDto,
  TimerResponseDto,
} from "@lootlog/client/main";
import {
  projectHeroRunRows,
  type HeroRunRow,
} from "@lootlog/domain/hero-run-rows";
import {
  isHeroRunResumable,
  isHeroRunOnBoard,
} from "@lootlog/domain/hero-runs";
import { getHeroSightingKey } from "@lootlog/domain/hero-sightings";
import { groupBy, uniqBy } from "es-toolkit";

type HeroTarget = {
  guildId: string;
  world: string;
  hero: { key: string; name: string; lvl: number };
};

type HeroRunBoardRow = HeroRunRow<
  HeroTarget,
  HeroRunResponseDto,
  TimerResponseDto
>;

export const HERO_RUN_GROUPS = [
  "running",
  "paused",
  "recent",
  "waiting",
] as const;

const getGroup = ({
  state,
}: HeroRunBoardRow): (typeof HERO_RUN_GROUPS)[number] => {
  if (state.kind === "running") return "running";

  if (state.kind !== "none" && isHeroRunResumable(state.run)) return "paused";

  return state.kind === "none" || state.kind === "stale" ? "waiting" : "recent";
};

export const projectHeroRunBoard = ({
  timers,
  ...context
}: {
  userId: string | undefined;
  now: number;
  runs: readonly HeroRunResponseDto[];
  timers: readonly TimerResponseDto[];
  sightings: readonly HeroSightingResponseDto[];
}) => {
  const { now, runs } = context;

  const heroes = uniqBy(
    [
      ...runs.map(({ guildId, world, hero }) => ({ guildId, world, hero })),
      ...timers
        .filter((timer) => timer.npc.type === "HERO" && !timer.deletedAt)
        .map(({ guildId, world, npc }) => ({
          guildId,
          world,
          hero: {
            key: getHeroSightingKey(npc.name),
            name: npc.name,
            lvl: npc.lvl,
          },
        })),
    ],
    ({ world, hero }) => `${world}:${hero.key}`,
  );

  return groupBy(
    projectHeroRunRows(heroes, { ...context, timers }).filter(
      ({ timer, state }) =>
        timer !== undefined ||
        (state.kind !== "none" && isHeroRunOnBoard(state.run, now)),
    ),
    getGroup,
  );
};
