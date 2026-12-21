import type { PracticeRivals } from "./practice-rivals";
import {
  fightChunks,
  type FightRangeTallier,
  type Fighters,
  type FightScore,
  fightScore,
  learnsAi,
} from "./fight-run";
import type {
  FightCountJob,
  FightTurnJob,
  FightGuideJob,
  FightJob,
  FightJobResult,
  FightSettleJob,
  FightTallyJob,
} from "./fight-score.worker";
import { clamp } from "es-toolkit";

export type FightScorer = (
  fighters: Fighters,
  runs: number,
  seed: number,
) => Promise<FightScore | null>;

export type FightSettler = (fighters: Fighters) => Promise<Fighters | null>;

const MAX_WORKERS = 8;

type Pending = {
  readonly job: FightJob;
  readonly resolve: (result: FightJobResult | null) => void;
  readonly reject: (error: Error) => void;
};

export const startFightScorer = (
  signal: AbortSignal,
  onLearning: (isLearning: boolean) => void,
  prepare?: (fighters: Fighters) => Promise<PracticeRivals>,
  size = clamp(navigator.hardwareConcurrency - 1, 1, MAX_WORKERS),
) => {
  const waiting: Pending[] = [];
  const working = new Map<number, Pending>();
  const idle: Worker[] = [];
  const workers: Worker[] = [];
  let activeSince = 0;
  let busyMs = 0;
  let nextId = 0;
  let learning = 0;
  let isClosed = signal.aborted;

  const settleAll = (settle: (pending: Pending) => void) => {
    for (const pending of [...working.values(), ...waiting]) settle(pending);

    working.clear();
    waiting.length = 0;
  };

  const hire = () => {
    if (workers.length >= size) return null;

    const worker = new Worker(
      new URL("./fight-score.worker.ts", import.meta.url),
      { type: "module" },
    );

    worker.addEventListener(
      "message",
      ({ data }: MessageEvent<FightJobResult>) => {
        working.get(data.id)?.resolve(data);
        working.delete(data.id);

        if (!working.size) busyMs += performance.now() - activeSince;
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

    workers.push(worker);

    return worker;
  };

  const dispatch = () => {
    while (waiting.length > 0) {
      const worker = idle.pop() ?? hire();

      if (!worker) return;

      const pending = waiting.shift();

      if (pending) {
        if (!working.size) activeSince = performance.now();
        working.set(pending.job.id, pending);
        worker.postMessage(pending.job);
      }
    }
  };

  const close = () => {
    if (!isClosed && learning > 0) onLearning(false);

    isClosed = true;

    for (const worker of workers) worker.terminate();
  };

  const learn = (change: 1 | -1) => {
    const wasLearning = learning > 0;

    learning += change;

    if (!isClosed && wasLearning !== learning > 0) onLearning(learning > 0);
  };

  signal.addEventListener("abort", () => {
    close();
    settleAll(({ resolve }) => resolve(null));
  });

  const run = (
    job:
      | Omit<FightTurnJob, "id">
      | Omit<FightGuideJob, "id">
      | Omit<FightCountJob, "id">
      | Omit<FightTallyJob, "id">
      | Omit<FightSettleJob, "id">,
  ) =>
    new Promise<FightJobResult | null>((resolve, reject) => {
      if (isClosed) {
        resolve(null);

        return;
      }

      nextId += 1;
      waiting.push({ job: { ...job, id: nextId }, resolve, reject });
      dispatch();
    });

  const count = async (job: Omit<FightCountJob, "id" | "kind">) => {
    const result = await run({ ...job, kind: "count" });

    return result?.kind === "count" ? result.count : null;
  };

  const tally =
    (seed: number): FightRangeTallier =>
    async (fighters, range) => {
      const result = await run({ kind: "tally", fighters, seed, ...range });

      return result?.kind === "tally" ? result.tally : null;
    };

  const settle: FightSettler = async (fighters) => {
    if (!learnsAi(fighters)) return fighters;

    learn(1);

    try {
      const practice = prepare ? await prepare(fighters) : undefined;
      const result = await run({ kind: "settle", fighters, practice });

      return result?.kind === "settle" ? result.fighters : null;
    } finally {
      learn(-1);
    }
  };

  const score: FightScorer = async (unsettled, runs, seed) => {
    const fighters = await settle(unsettled);

    if (!fighters) return null;

    const counts = await Promise.all(
      fightChunks(runs).map((chunk) => count({ fighters, seed, ...chunk })),
    );

    const counted = counts.filter((entry) => entry !== null);

    return counted.length === counts.length ? fightScore(counted, runs) : null;
  };

  const guide = async (fighters: Fighters, seed: number) => {
    const practice =
      prepare && learnsAi(fighters) ? await prepare(fighters) : undefined;

    const result = await run({ kind: "guide", fighters, practice, seed });

    return result?.kind === "guide" ? result.guide : null;
  };

  const compareTurn = async (
    decision: FightTurnJob["decision"],
    action: number,
  ) => {
    const result = await run({ kind: "turn", decision, action });

    return result?.kind === "turn" ? result.comparison : null;
  };

  return {
    busySeconds: () => busyMs / 1000,
    compareTurn,
    guide,
    score,
    settle,
    tally,
    workers: size,
    close,
  };
};
