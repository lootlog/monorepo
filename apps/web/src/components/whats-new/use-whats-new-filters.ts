import {
  CHANGELOG_ENTRY_TYPES,
  CHANGELOG_SURFACES,
} from "@lootlog/changelog/changelog";
import { Schema } from "effect";
import { createQueryFilters } from "@/hooks/create-query-filters";
import {
  defineSearchParams,
  SearchParamString,
  searchParamList,
} from "@/lib/router/search-params";

export const whatsNewSearchParams = defineSearchParams(
  {
    surfaces: searchParamList(Schema.Literals(CHANGELOG_SURFACES)),
    types: searchParamList(Schema.Literals(CHANGELOG_ENTRY_TYPES)),
    q: SearchParamString,
  },
  { surfaces: [], types: [], q: "" },
);

export const useWhatsNewFilters = createQueryFilters(whatsNewSearchParams);
