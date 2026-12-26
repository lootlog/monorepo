import type { HeroRunResponseDto } from "@lootlog/client/main";
import type { HeroRunState } from "@lootlog/domain/hero-runs";
import {
  CircleCheck,
  History,
  Route,
  CircleSlash,
  Footprints,
  Skull,
  Sparkles,
} from "lucide-react";

const SETTLED = {
  tileClassName: "bg-muted text-muted-foreground",
  textClassName: "text-muted-foreground",
};

export const HERO_RUN_STATUS_APPEARANCE = {
  running: {
    icon: Footprints,
    tileClassName: "bg-signal-ready/12 text-signal-ready",
    textClassName: "text-signal-ready",
  },
  found: {
    icon: Sparkles,
    tileClassName: "bg-signal-timer/12 text-signal-timer",
    textClassName: "text-signal-timer",
  },
  empty: { icon: CircleCheck, ...SETTLED },
  interrupted: { icon: CircleSlash, ...SETTLED },
  killed: { icon: Skull, ...SETTLED },
  stale: { icon: History, ...SETTLED },
  none: {
    icon: Route,
    ...SETTLED,
    tileClassName: "bg-primary/10 text-primary",
  },
} as const;

export type HeroRunStatus = keyof typeof HERO_RUN_STATUS_APPEARANCE &
  (HeroRunState<HeroRunResponseDto>["kind"] | "killed");

const FINISHED_STATUS = {
  EMPTY: "empty",
  FOUND: "found",
  INTERRUPTED: "interrupted",
  KILLED: "killed",
} as const;

export const getFinishedHeroRunStatus = ({
  outcome,
}: HeroRunResponseDto): HeroRunStatus =>
  outcome === null ? "running" : FINISHED_STATUS[outcome];
