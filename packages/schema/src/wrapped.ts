import { Schema } from "effect";
import { DateTimeString, FiniteNumber } from "./http-scalars.js";

const Count = FiniteNumber.check(
  Schema.isInt(),
  Schema.isGreaterThanOrEqualTo(0),
);

export const WRAPPED_STYLES = [
  "forge",
  "card",
  "poster",
  "item",
  "glass",
  "casino",
  "stars",
  "circle",
] as const;

export type WrappedStyle = typeof WrappedStyle.Type;

export const WrappedStyle = Schema.Literals(WRAPPED_STYLES);

export const WRAPPED_LEGENDARY_BONUSES = [
  "verycrit",
  "curse",
  "lastheal",
  "holytouch",
  "glare",
  "cleanse",
  "anguish",
] as const;

export type WrappedPvp = typeof WrappedPvp.Type;

export const WrappedPvp = Schema.Struct({
  battles: Count,
  wins: Count,
  losses: Count,
  longestWinStreak: Count,
  damageDealt: Count,
  criticalHits: Count,
  evasions: Count,
  blocks: Count,
  nemesis: Schema.NullOr(Schema.Struct({ name: Schema.String, losses: Count })),
  favouriteVictim: Schema.NullOr(
    Schema.Struct({ name: Schema.String, wins: Count }),
  ),
  giantSlain: Schema.NullOr(
    Schema.Struct({ name: Schema.String, levelGap: Count }),
  ),
  legendaryBonuses: Schema.Array(
    Schema.Struct({
      bonus: Schema.Literals(WRAPPED_LEGENDARY_BONUSES),
      count: Count,
    }),
  ),
}).annotate({ identifier: "WrappedPvpDto" });

export type WrappedOnline = typeof WrappedOnline.Type;

export const WrappedOnline = Schema.Struct({
  trackedSince: Schema.NullOr(DateTimeString),
  minutes: Count,
  activeDays: Count,
  longestDayStreak: Count,
  longestSessionMinutes: Count,
  latestLogout: Schema.NullOr(
    Schema.String.check(Schema.isPattern(/^\d{2}:\d{2}$/)),
  ),
  minutesByHour: Schema.Array(Count),
  minutesByWeekday: Schema.Array(Count),
  worlds: Schema.Array(Schema.Struct({ world: Schema.String, minutes: Count })),
}).annotate({ identifier: "WrappedOnlineDto" });

export const WrappedYearOfUser = Schema.Struct({
  userId: Schema.String,
  start: DateTimeString,
  end: DateTimeString,
});
