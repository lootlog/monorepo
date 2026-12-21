import { trainTurn, type TrainingDecision } from "./fight-training";
import type { DecisionComparison } from "./fight-comparison";
import { fightGuide, type FightGuide } from "./fight-guide";
import type { PracticeRivals } from "./practice-rivals";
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
  readonly practice?: PracticeRivals;
  readonly kind: "settle";
  readonly id: number;
  readonly fighters: Fighters;
};

export type FightGuideJob = {
  readonly kind: "guide";
  readonly id: number;
  readonly fighters: Fighters;
  readonly practice?: PracticeRivals;
  readonly seed: number;
};

export type FightTurnJob = {
  readonly kind: "turn";
  readonly id: number;
  readonly decision: TrainingDecision;
  readonly action: number;
};

export type FightJob =
  | FightTurnJob
  | FightGuideJob
  | FightCountJob
  | FightTallyJob
  | FightSettleJob;

export type FightJobResult =
  | {
      readonly kind: "turn";
      readonly id: number;
      readonly comparison: DecisionComparison | null;
    }
  | { readonly kind: "guide"; readonly id: number; readonly guide: FightGuide }
  | { readonly kind: "count"; readonly id: number; readonly count: FightCount }
  | { readonly kind: "tally"; readonly id: number; readonly tally: FightTally }
  | {
      readonly kind: "settle";
      readonly id: number;
      readonly fighters: Fighters;
    };

const resultOf = (job: FightJob): FightJobResult => {
  switch (job.kind) {
    case "turn":
      return {
        kind: "turn",
        id: job.id,
        comparison: trainTurn(job.decision, job.action),
      };
    case "guide":
      return {
        kind: "guide",
        id: job.id,
        guide: fightGuide(withSettledAi(job.fighters, job.practice), job.seed),
      };
    case "settle":
      return {
        kind: "settle",
        id: job.id,
        fighters: withSettledAi(job.fighters, job.practice),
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
