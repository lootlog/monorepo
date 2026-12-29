import { GetHeroRunRankingWeek } from "@lootlog/client/main";
import { optionalOrUndefined } from "@lootlog/schema/stored-value";
import { Schema } from "effect";

export const HERO_RUN_VIEWS = ["now", "spots", "history", "ranking"] as const;

export type HeroRunView = (typeof HERO_RUN_VIEWS)[number];

export const parseHeroRunsSearch = Schema.decodeUnknownSync(
  Schema.Struct({
    view: optionalOrUndefined(Schema.Literals(HERO_RUN_VIEWS)),
    week: optionalOrUndefined(Schema.Enum(GetHeroRunRankingWeek)),
  }),
);
