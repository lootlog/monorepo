import { formatWrappedCount } from "@lootlog/schema/wrapped-headline";
import { compact, maxBy, upperFirst } from "es-toolkit";
import type { TFunction } from "i18next";
import {
  countHeadline,
  tier,
  type Say,
  type WrappedScreen,
} from "./wrapped-screen";
import type { WrappedStats } from "./wrapped-title";

const MAX_ROSTER_ROWS = 6;

const MAX_WORLD_ROWS = 5;

const MAX_NAMED_WORLDS = 4;

const LISTED_FROM_CHARACTERS = 3;

const LISTED_FROM_WORLDS = 3;

const base = { chapter: "roster", tone: "night" } as const;

export const rosterChapter = (
  { roster, loots }: WrappedStats,
  t: TFunction,
  say: Say,
): Array<WrappedScreen | false | null | undefined> => {
  const [main] = roster.characters;

  if (!main || roster.characterCount < 2) return [];

  const worlds = roster.worlds.map(({ world }) => upperFirst(world));
  const isOnManyWorlds = worlds.length > 1;

  const catcher = maxBy(
    roster.characters,
    ({ legendsCaught }) => legendsCaught,
  );

  const forgotten = roster.forgotten;
  const share = Math.round((main.loots / Math.max(loots.total, 1)) * 100);

  return [
    {
      ...base,
      kind: "number",
      id: "roster",
      label: t("wrapped.story.roster.label"),
      lead: say("wrapped.story.roster.lead"),
      headline: countHeadline(roster.characterCount),
      unit: t("wrapped.story.roster.unit", { count: roster.characterCount }),
      sub: isOnManyWorlds
        ? t("wrapped.story.roster.worlds", {
            count: worlds.length,
            names: worlds.slice(0, MAX_NAMED_WORLDS).join(", "),
          })
        : t("wrapped.story.roster.oneWorld", { name: worlds[0] }),
      roast: t(
        tier(
          roster.characterCount,
          [
            [20, "wrapped.story.roster.roastArmy"],
            [6, "wrapped.story.roster.roastSquad"],
          ],
          "wrapped.story.roster.roastFew",
        ),
      ),
    },
    {
      ...base,
      kind: "reveal",
      id: "mainCharacter",
      label: t("wrapped.story.mainCharacter.place"),
      isBest: false,
      place: t("wrapped.story.mainCharacter.place"),
      name: main.name,
      line: t("wrapped.story.mainCharacter.line", {
        count: main.loots,
        loots: formatWrappedCount(main.loots),
        share,
      }),
      art: main.icon ? { kind: "outfit", icon: main.icon } : null,
      companion: null,
      facts: compact([
        {
          label: t("wrapped.story.mainCharacter.world"),
          value: upperFirst(main.world),
        },
        main.legendsCaught > 0 && {
          label: t("wrapped.story.mainCharacter.legends"),
          value: formatWrappedCount(main.legendsCaught),
        },
      ]),
    },
    roster.characters.length >= LISTED_FROM_CHARACTERS && {
      ...base,
      kind: "list",
      id: "rosterList",
      label: say("wrapped.story.rosterList.title"),
      title: say("wrapped.story.rosterList.title"),
      isRanked: true,
      rows: roster.characters.slice(0, MAX_ROSTER_ROWS).map((character) => ({
        label: character.name,
        value: isOnManyWorlds
          ? t("wrapped.story.rosterList.onWorld", {
              world: upperFirst(character.world),
              loots: formatWrappedCount(character.loots),
            })
          : formatWrappedCount(character.loots),
        art: character.icon
          ? { kind: "outfit" as const, icon: character.icon }
          : undefined,
      })),
      footer: t("wrapped.story.rosterList.footer"),
    },
    worlds.length >= LISTED_FROM_WORLDS && {
      ...base,
      kind: "list",
      id: "worlds",
      label: say("wrapped.story.worlds.title"),
      title: say("wrapped.story.worlds.title"),
      isRanked: false,
      rows: roster.worlds.slice(0, MAX_WORLD_ROWS).map((world) => ({
        label: upperFirst(world.world),
        value: compact([
          t("wrapped.story.worlds.loots", {
            count: world.loots,
            loots: formatWrappedCount(world.loots),
          }),
          world.legends > 0 &&
            t("wrapped.story.worlds.legends", {
              count: world.legends,
              legends: formatWrappedCount(world.legends),
            }),
        ]).join(", "),
      })),
    },
    catcher &&
      catcher !== main &&
      catcher.legendsCaught > main.legendsCaught && {
        ...base,
        kind: "statement",
        id: "catcher",
        label: t("wrapped.story.catcher.lead"),
        lead: t("wrapped.story.catcher.lead"),
        text: catcher.name,
        sub: say("wrapped.story.catcher.sub", {
          legends: formatWrappedCount(catcher.legendsCaught),
        }),
      },
    forgotten && {
      ...base,
      kind: "statement",
      id: "forgotten",
      label: say("wrapped.story.forgotten.lead"),
      lead: say("wrapped.story.forgotten.lead"),
      text: forgotten.name,
      sub: t("wrapped.story.forgotten.sub", {
        count: forgotten.loots,
        world: upperFirst(forgotten.world),
      }),
      roast: t("wrapped.story.forgotten.roast"),
    },
  ];
};
