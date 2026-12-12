import { countFights, type Fighters } from "./fight-run";

export type FightCountJob = {
  readonly id: number;
  readonly fighters: Fighters;
  readonly seed: number;
  readonly from: number;
  readonly to: number;
};

addEventListener("message", ({ data }: MessageEvent<FightCountJob>) => {
  postMessage({
    id: data.id,
    count: countFights(data.fighters, data.seed, data.from, data.to),
  });
});
