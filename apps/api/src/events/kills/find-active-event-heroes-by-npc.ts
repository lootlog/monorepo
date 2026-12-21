import type { ActiveEventHeroStore } from "#src/events/kills/active-event-hero.repository";
import { foldText } from "@lootlog/domain/text-fold";
import { Effect } from "effect";

const comparableNpcName = (name: string) =>
  foldText(name).trim().toLowerCase().replace(/\s+/g, " ");

export function findActiveEventHeroesByNpc(
  repository: ActiveEventHeroStore,
  guildId: string,
  world: string,
  npcId: number,
  npcName: string,
  npcLvl?: number,
  now = new Date(),
) {
  const killedName = comparableNpcName(npcName);

  return repository.findActiveHeroes(guildId, world, now).pipe(
    Effect.map((heroes) =>
      [...Map.groupBy(heroes, ({ event }) => event.id).values()]
        .flatMap((group) => {
          const bound = group.filter(
            ({ eventHero }) => eventHero.npcId === npcId,
          );

          if (bound.length > 0) return bound.length === 1 ? bound : [];

          const candidates = group.filter(
            ({ eventHero: hero }) =>
              hero.npcId === null &&
              (npcLvl === undefined ||
                hero.npcLvl === null ||
                hero.npcLvl === npcLvl) &&
              comparableNpcName(hero.npcName) === killedName,
          );

          const exact = candidates.filter(
            ({ eventHero }) => eventHero.npcName === npcName,
          );

          return exact.length === 1
            ? exact
            : candidates.length === 1
              ? candidates
              : [];
        })
        .sort((leftHero, rightHero) => {
          const leftStart =
            leftHero.event.startsAt?.getTime() ??
            leftHero.event.createdAt?.getTime?.() ??
            0;

          const rightStart =
            rightHero.event.startsAt?.getTime() ??
            rightHero.event.createdAt?.getTime?.() ??
            0;

          return rightStart - leftStart;
        }),
    ),
  );
}
