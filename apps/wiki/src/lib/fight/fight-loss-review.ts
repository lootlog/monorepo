import type { FightSetup } from "./fight-events";
import type { PracticeDecision } from "./fight-lessons";
import { fightSeed } from "./fight-random";
import { fightOnce } from "./fight-simulator";
import type { DuelLesson } from "./fight-skills";

const REPLAYS = 6;

const replayLoss = (
  setup: FightSetup,
  seat: number,
  seed: number,
  decisions: PracticeDecision[],
) => {
  let bestGain = 1;
  let best: DuelLesson | undefined;

  const moments = new Set([
    decisions.at(-1),
    decisions[0],
    decisions[Math.floor(decisions.length / 2)],
  ]);

  for (const moment of moments) {
    if (!moment) continue;
    const { move, choices } = moment;

    const wins = (lesson?: DuelLesson) => {
      let total = 0;

      for (let run = 0; run < REPLAYS; run++) {
        const branch = {
          move,
          lesson,
          seed: fightSeed(seed ^ 0x287a91b7, run),
        };

        const result = fightOnce(setup, seed, undefined, false, {
          seat,
          branch,
        });

        if (result.winner === seat) total++;
      }

      return total;
    };

    const before = wins();

    if (REPLAYS - before <= bestGain) continue;

    for (const lesson of choices.slice(0, 4)) {
      const gain = wins(lesson) - before;

      if (gain > bestGain) {
        bestGain = gain;
        best = lesson;
      }
    }
  }

  return best;
};

export const learnFromLoss = (
  practices: readonly FightSetup[],
  seat: number,
) => {
  let reviewed = 0;

  for (const [index, setup] of practices.entries()) {
    const decisions: PracticeDecision[] = [];
    const seed = fightSeed(0xc3e548a1, index);

    const result = fightOnce(setup, seed, undefined, false, {
      seat,
      observe: (decision) => decisions.push(decision),
    });

    if (result.winner === null || result.winner === seat || !decisions.length)
      continue;

    const lesson = replayLoss(setup, seat, seed, decisions);
    reviewed++;

    if (lesson || reviewed >= 2) return lesson;
  }
};
