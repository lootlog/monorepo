import {
  countFights,
  type FightCount,
  type Fighters,
  tallyFightRange,
  withSettledAi,
} from "./fight-run";
import type { FightTally } from "./fight-summary";

export type FightCountJob = {
  readonly kind: "count";
  readonly id: number;
  readonly fighters: Fighters;
  readonly seed: number;
  readonly from: number;
  readonly to: number;
};

export type FightTallyJob = {
  readonly kind: "tally";
  readonly id: number;
  readonly fighters: Fighters;
  readonly seed: number;
  readonly from: number;
  readonly to: number;
};

export type FightSettleJob = {
  readonly kind: "settle";
  readonly id: number;
  readonly fighters: Fighters;
};

export type FightJob = FightCountJob | FightTallyJob | FightSettleJob;

export type FightJobResult =
  | { readonly kind: "count"; readonly id: number; readonly count: FightCount }
  | { readonly kind: "tally"; readonly id: number; readonly tally: FightTally }
  | {
      readonly kind: "settle";
      readonly id: number;
      readonly fighters: Fighters;
    };

const resultOf = (job: FightJob): FightJobResult => {
  switch (job.kind) {
    case "settle":
      return {
        kind: "settle",
        id: job.id,
        fighters: withSettledAi(job.fighters),
      };
    case "tally":
      return {
        kind: "tally",
        id: job.id,
        tally: tallyFightRange(job.fighters, job.seed, job.from, job.to),
      };
    default:
      return {
        kind: "count",
        id: job.id,
        count: countFights(job.fighters, job.seed, job.from, job.to),
      };
  }
};

addEventListener("message", ({ data }: MessageEvent<FightJob>) => {
  postMessage(resultOf(data));
});
