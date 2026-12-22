import { Schema } from "effect";

export const HeroRunOutcome = {
  EMPTY: "EMPTY",
  FOUND: "FOUND",
  INTERRUPTED: "INTERRUPTED",
  KILLED: "KILLED",
} as const;

export type HeroRunOutcome =
  (typeof HeroRunOutcome)[keyof typeof HeroRunOutcome];

export const HeroRunOutcomeSchema = Schema.Literals([
  HeroRunOutcome.EMPTY,
  HeroRunOutcome.FOUND,
  HeroRunOutcome.INTERRUPTED,
  HeroRunOutcome.KILLED,
]);
