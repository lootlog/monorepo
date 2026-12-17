import { Schema } from "effect";
import {
  defineSearchParams,
  SearchParamString,
  searchParamList,
} from "@/lib/router/search-params";
import { createQueryFilters } from "./create-query-filters";

export const activityLogsSearchParams = defineSearchParams(
  {
    types: searchParamList(Schema.String),
    sources: searchParamList(Schema.String),
    startDate: SearchParamString,
    endDate: SearchParamString,
    name: SearchParamString,
    clanName: SearchParamString,
  },
  {
    types: [],
    sources: [],
    startDate: "",
    endDate: "",
    name: "",
    clanName: "",
  },
);

export const useActivityLogsFilters = createQueryFilters(
  activityLogsSearchParams,
);
