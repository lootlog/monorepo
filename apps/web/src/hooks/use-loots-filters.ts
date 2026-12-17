import { Schema } from "effect";
import {
  defineSearchParams,
  SearchParamString,
  searchParamList,
} from "@/lib/router/search-params";
import { createQueryFilters } from "./create-query-filters";

const SearchParamStrings = searchParamList(Schema.String);

export const lootsSearchParams = defineSearchParams(
  {
    search: SearchParamString,
    npcTypes: SearchParamStrings,
    npcs: SearchParamStrings,
    npcLevelMin: SearchParamString,
    npcLevelMax: SearchParamString,
    rarities: SearchParamStrings,
    professions: SearchParamStrings,
    itemLevelMin: SearchParamString,
    itemLevelMax: SearchParamString,
    hid: SearchParamString,
    itemNames: SearchParamStrings,
    players: SearchParamStrings,
    playerLevelMin: SearchParamString,
    playerLevelMax: SearchParamString,
  },
  {
    search: "",
    npcTypes: [],
    npcs: [],
    npcLevelMin: "",
    npcLevelMax: "",
    rarities: [],
    professions: [],
    itemLevelMin: "",
    itemLevelMax: "",
    hid: "",
    itemNames: [],
    players: [],
    playerLevelMin: "",
    playerLevelMax: "",
  },
);

export type LootsFilters = ReturnType<typeof lootsSearchParams.read>;

export const useLootsFilters = createQueryFilters(lootsSearchParams);
