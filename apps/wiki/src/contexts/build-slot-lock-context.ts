import { createContext, useContext } from "react";
import type { BuildSlotId } from "@/lib/build-finder/build-pool";

export type BuildSlotLocks = {
  readonly locked: readonly BuildSlotId[];
  readonly disabled: boolean;
  readonly toggle: (slotId: BuildSlotId) => void;
  readonly setAll: (isLocked: boolean) => void;
};

export const BuildSlotLockContext = createContext<BuildSlotLocks | null>(null);

export const useBuildSlotLocks = () => useContext(BuildSlotLockContext);
