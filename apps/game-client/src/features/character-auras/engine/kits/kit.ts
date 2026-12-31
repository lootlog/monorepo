import type { Brush } from "../decor";
import type { TrailingSprings } from "../physics";
import type { AuraPlacement } from "../placement";

export interface AuraKit {
  burst: { length: number; release: number };
  springStiffness: readonly number[];
  pieces: (
    b: Brush,
    place: AuraPlacement,
    front: boolean,
    burst: number,
    offsets: TrailingSprings["offsets"] | undefined,
    burstFacing: AuraPlacement["facing"],
  ) => void;
}

export function span(burst: number, from: number, to: number): number {
  if (burst < from) return 0;

  return Math.min(1, (burst - from) / (to - from));
}
