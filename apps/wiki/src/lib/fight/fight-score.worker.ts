import {
  countFights,
  type FightCount,
  type Fighters,
  withSettledAi,
} from "./fight-run";

export type FightCountJob = {
  readonly kind: "count";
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

export type FightJob = FightCountJob | FightSettleJob;

export type FightJobResult =
  | { readonly kind: "count"; readonly id: number; readonly count: FightCount }
  | {
      readonly kind: "settle";
      readonly id: number;
      readonly fighters: Fighters;
    };

const resultOf = (job: FightJob): FightJobResult =>
  job.kind === "settle"
    ? { kind: "settle", id: job.id, fighters: withSettledAi(job.fighters) }
    : {
        kind: "count",
        id: job.id,
        count: countFights(job.fighters, job.seed, job.from, job.to),
      };

addEventListener("message", ({ data }: MessageEvent<FightJob>) => {
  postMessage(resultOf(data));
});
