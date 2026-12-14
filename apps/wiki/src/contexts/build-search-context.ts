import { createContext, useContext } from "react";
import type { EquipmentSet } from "@lootlog/domain/equipment-set";
import type {
  BuildRival,
  BuildRun,
  BuildRunProgress,
  BuildSettings,
} from "@/lib/build-finder/build-run";
import type { FightSide } from "@/lib/fight/fight-run";

export type BuildSearchFighter = Pick<EquipmentSet, "profession" | "level">;

export type BuildSearchJob = {
  readonly side: FightSide;
  readonly against: BuildRival;
  readonly searched: BuildSearchFighter;
  readonly rival: BuildSearchFighter | null;
  readonly settings: BuildSettings;
  readonly inputs: string;
  readonly summary: string;
};

export type BuildSearchEntry = BuildSearchJob & {
  readonly id: number;
  readonly startedAt: number;
} & (
    | { readonly status: "running"; readonly progress: BuildRunProgress | null }
    | {
        readonly status: "done";
        readonly run: BuildRun;
        readonly isApplied: boolean;
      }
    | { readonly status: "failed" }
  );

export type BuildSearchTask = (context: {
  readonly signal: AbortSignal;
  readonly onProgress: (progress: BuildRunProgress) => void;
}) => Promise<BuildRun | "aborted" | "failed">;

type BuildSearchContextValue = {
  entries: readonly BuildSearchEntry[];
  settings: BuildSettings | null;
  changeSettings: (settings: BuildSettings) => void;
  start: (job: BuildSearchJob, task: BuildSearchTask) => number | null;
  cancel: () => void;
  markApplied: (id: number, isApplied: boolean) => void;
  dismiss: (id: number) => void;
};

export const BuildSearchContext = createContext<BuildSearchContextValue | null>(
  null,
);

export const useBuildSearch = () => {
  const value = useContext(BuildSearchContext);

  if (!value) throw new Error("useBuildSearch needs a BuildSearchProvider.");

  return value;
};

export const runningSearch = (entries: readonly BuildSearchEntry[]) =>
  entries.find((entry) => entry.status === "running");
