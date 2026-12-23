import {
  defineSearchParams,
  searchParamLiteral,
} from "@/lib/router/search-params";

export const EVENT_GUARD_FILTERS = [
  "all",
  "active",
  "gaps",
  "free",
  "afk",
  "mine",
] as const;

export const eventGuardSearchParams = defineSearchParams(
  { filter: searchParamLiteral(EVENT_GUARD_FILTERS) },
  { filter: "all" },
);
