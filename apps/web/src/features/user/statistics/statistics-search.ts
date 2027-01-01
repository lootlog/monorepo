import { Schema, SchemaTransformation } from "effect";
import { ExcludedLootCharacters } from "@lootlog/schema/http-scalars";
import {
  optionalOrUndefined,
  requiredWithFallback,
} from "@lootlog/schema/stored-value";
import { CoercedFinite } from "@/lib/lenient-schema";
import { TRACKABLE_NPC_TYPES } from "@lootlog/domain/npc-type";

export const STATISTICS_TABS = [
  "overview",
  "activity",
  "monsters",
  "loots",
  "legends",
] as const;

export const STATISTICS_DAYS = [7, 30, 90, 365] as const;

export const STATISTICS_SORT_FIELDS = {
  monsters: ["kills", "change", "legends", "caught"],
  legends: ["legends", "caught", "kills"],
} as const;

const STATISTICS_SORTS = ["kills", "change", "legends", "caught"] as const;

export type StatisticsSort = (typeof STATISTICS_SORTS)[number];

export type StatisticsSortTab = keyof typeof STATISTICS_SORT_FIELDS;

export type StatisticsTab = (typeof STATISTICS_TABS)[number];

export type StatisticsDays = (typeof STATISTICS_DAYS)[number];

export type StatisticsNpcType = (typeof TRACKABLE_NPC_TYPES)[number];

export const toNpcType = (value: string | null) =>
  TRACKABLE_NPC_TYPES.find((type) => type === value);

export type StatisticsSearch = {
  tab: StatisticsTab;
  days: StatisticsDays;
  world?: string;
  characterId?: string;
  excludedCharacters?: string;
  npcType?: StatisticsNpcType;
  sort?: StatisticsSort;
  asc?: true;
  q?: string;
};

export const resolveStatisticsSort = (
  tab: StatisticsSortTab,
  search: Pick<StatisticsSearch, "sort" | "asc">,
) => {
  const fields: readonly StatisticsSort[] = STATISTICS_SORT_FIELDS[tab];

  return search.sort && fields.includes(search.sort)
    ? { field: search.sort, asc: search.asc === true }
    : { field: fields[0] ?? "kills", asc: false };
};

const optionalSearchValue = <To extends Schema.Codec<string>>(
  to: To,
  normalize: (value: string) => To["Type"] | undefined,
) =>
  optionalOrUndefined(
    Schema.String.pipe(
      Schema.decodeTo(
        Schema.UndefinedOr(to),
        SchemaTransformation.transform<To["Type"] | undefined, string>({
          decode: normalize,
          encode: (value) => value ?? "",
        }),
      ),
    ),
  );

const searchText = (prepare: (value: string) => string) =>
  optionalSearchValue(
    Schema.String,
    (value) => prepare(value).slice(0, 100) || undefined,
  );

const StatisticsSearchSchema = Schema.Struct({
  tab: requiredWithFallback(Schema.Literals(STATISTICS_TABS), "overview"),
  days: requiredWithFallback(
    CoercedFinite.pipe(
      Schema.decodeTo(
        Schema.Literals(STATISTICS_DAYS),
        SchemaTransformation.transform<StatisticsDays, number>({
          decode: (days) =>
            STATISTICS_DAYS.find((value) => value === days) ?? 30,
          encode: (days) => days,
        }),
      ),
    ),
    30,
  ),
  world: searchText((world) => world.trim()),
  characterId: searchText((id) => id.trim()),
  excludedCharacters: optionalOrUndefined(ExcludedLootCharacters),
  npcType: optionalSearchValue(Schema.Literals(TRACKABLE_NPC_TYPES), toNpcType),
  sort: optionalOrUndefined(Schema.Literals(STATISTICS_SORTS)),
  q: searchText((q) => q),
  asc: optionalOrUndefined(
    Schema.Literals([true, "true"]).pipe(
      Schema.decodeTo(
        Schema.Literal(true),
        SchemaTransformation.transform<true, true | "true">({
          decode: () => true,
          encode: (asc) => asc,
        }),
      ),
    ),
  ),
});

export const parseStatisticsSearch = Schema.decodeUnknownSync(
  StatisticsSearchSchema.pipe(
    Schema.decode(
      SchemaTransformation.transform<
        typeof StatisticsSearchSchema.Type,
        typeof StatisticsSearchSchema.Type
      >({
        decode: (search) =>
          search.world ? search : { ...search, characterId: undefined },
        encode: (search) => search,
      }),
    ),
  ),
);
