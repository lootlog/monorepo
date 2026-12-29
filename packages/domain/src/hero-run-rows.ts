import {
  getHeroRunState,
  isRunningHero,
  type HeroRunState,
} from "./hero-runs.js";
import { isCurrentHeroSighting, isSightedHeroTimer } from "./hero-sightings.js";
import { comparePolish } from "./locale.js";

type HeroScope = {
  readonly guildId: string;
  readonly world: string;
  readonly hero: { readonly key: string; readonly name: string };
};

type RowRun = HeroScope &
  Parameters<typeof isRunningHero>[0] &
  NonNullable<Parameters<typeof getHeroRunState>[0]>;

type RowTimer = Parameters<typeof isSightedHeroTimer>[0] &
  NonNullable<Parameters<typeof isCurrentHeroSighting>[2]>;

type RowSighting = HeroScope &
  Parameters<typeof isCurrentHeroSighting>[0] & { readonly mapName: string };

export type HeroRunRow<
  Scope extends HeroScope,
  Run extends RowRun,
  Timer extends RowTimer,
> = Scope & {
  readonly timer: Timer | undefined;
  readonly state: HeroRunState<Run>;
  readonly mine: boolean;
  readonly sightedMap: string | undefined;
};

type RowContext<Run, Timer> = {
  readonly userId: string | undefined;
  readonly now: number;
  readonly runs: readonly Run[];
  readonly timers: readonly Timer[];
  readonly sightings: readonly RowSighting[];
};

const isSameHero = (left: HeroScope, right: HeroScope) =>
  left.guildId === right.guildId &&
  left.world === right.world &&
  left.hero.key === right.hero.key;

export const findHeroRunTimer = <Timer extends RowTimer>(
  timers: readonly Timer[],
  scope: Parameters<typeof isSightedHeroTimer>[1],
) =>
  timers.find((timer) => !timer.deletedAt && isSightedHeroTimer(timer, scope));

export const projectHeroRunRows = <
  Scope extends HeroScope,
  Run extends RowRun,
  Timer extends RowTimer,
>(
  heroes: readonly Scope[],
  { userId, now, runs, timers, sightings }: RowContext<Run, Timer>,
): HeroRunRow<Scope, Run, Timer>[] => {
  const rank = ({ mine, state }: HeroRunRow<Scope, Run, Timer>) =>
    mine ? 0 : state.kind === "running" ? 1 : 2;

  const respawnAt = ({ timer }: HeroRunRow<Scope, Run, Timer>) =>
    timer ? Date.parse(timer.maxSpawnTime) : Number.MAX_SAFE_INTEGER;

  return heroes
    .map((scope): HeroRunRow<Scope, Run, Timer> => {
      const timer = findHeroRunTimer(timers, scope);

      const state = getHeroRunState(
        runs.find((run) => isSameHero(run, scope)),
        timer,
        now,
      );

      return {
        ...scope,
        timer,
        state,
        mine: state.kind === "running" && isRunningHero(state.run, userId, now),
        sightedMap: sightings.find(
          (sighting) =>
            isSameHero(sighting, scope) &&
            isCurrentHeroSighting(sighting, now, timer),
        )?.mapName,
      };
    })
    .sort(
      (a, b) =>
        rank(a) - rank(b) ||
        respawnAt(a) - respawnAt(b) ||
        comparePolish(a.hero.name, b.hero.name),
    );
};
