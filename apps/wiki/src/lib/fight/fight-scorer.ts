import {
  type FightCount,
  type Fighters,
  type FightScore,
  fightScore,
  withSettledAi,
} from "./fight-run";
import type { FightCountJob } from "./fight-score.worker";

export type FightScorer = (
  fighters: Fighters,
  runs: number,
  seed: number,
) => Promise<FightScore | null>;

const FIGHT_CHUNK_RUNS = 250;

const MAX_WORKERS = 8;

type Pending = {
  readonly job: FightCountJob;
  readonly resolve: (count: FightCount | null) => void;
  readonly reject: (error: Error) => void;
};

const fightChunks = (runs: number) =>
  Array.from({ length: Math.ceil(runs / FIGHT_CHUNK_RUNS) }, (_, chunk) => ({
    from: chunk * FIGHT_CHUNK_RUNS,
    to: Math.min(runs, (chunk + 1) * FIGHT_CHUNK_RUNS),
  }));

export const startFightScorer = (signal: AbortSignal) => {
  const size = Math.min(
    MAX_WORKERS,
    Math.max(1, navigator.hardwareConcurrency - 1),
  );

  const waiting: Pending[] = [];
  const working = new Map<number, Pending>();
  const idle: Worker[] = [];
  let nextId = 0;
  let isClosed = signal.aborted;

  const settleAll = (settle: (pending: Pending) => void) => {
    for (const pending of [...working.values(), ...waiting]) settle(pending);

    working.clear();
    waiting.length = 0;
  };

  const dispatch = () => {
    while (idle.length > 0 && waiting.length > 0) {
      const pending = waiting.shift();
      const worker = idle.pop();

      if (pending && worker) {
        working.set(pending.job.id, pending);
        worker.postMessage(pending.job);
      }
    }
  };

  const workers = isClosed
    ? []
    : Array.from({ length: size }, () => {
        const worker = new Worker(
          new URL("./fight-score.worker.ts", import.meta.url),
          { type: "module" },
        );

        worker.addEventListener(
          "message",
          ({ data }: MessageEvent<{ id: number; count: FightCount }>) => {
            working.get(data.id)?.resolve(data.count);
            working.delete(data.id);
            idle.push(worker);
            dispatch();
          },
        );

        worker.addEventListener("error", (event) => {
          close();
          settleAll(({ reject }) =>
            reject(new Error(event.message || "A fight worker failed.")),
          );
        });

        idle.push(worker);

        return worker;
      });

  const close = () => {
    isClosed = true;

    for (const worker of workers) worker.terminate();
  };

  signal.addEventListener("abort", () => {
    close();
    settleAll(({ resolve }) => resolve(null));
  });

  const count = (job: Omit<FightCountJob, "id">) =>
    new Promise<FightCount | null>((resolve, reject) => {
      if (isClosed) {
        resolve(null);

        return;
      }

      nextId += 1;
      waiting.push({ job: { ...job, id: nextId }, resolve, reject });
      dispatch();
    });

  const score: FightScorer = async (unsettled, runs, seed) => {
    const fighters = withSettledAi(unsettled);

    const counts = await Promise.all(
      fightChunks(runs).map((chunk) => count({ fighters, seed, ...chunk })),
    );

    const counted = counts.filter((entry) => entry !== null);

    return counted.length === counts.length ? fightScore(counted, runs) : null;
  };

  return { score, workers: workers.length, close };
};
