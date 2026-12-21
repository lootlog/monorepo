import {
  CHANGELOG_SURFACES,
  type ChangelogItem,
} from "@lootlog/changelog/changelog";
import { queryOptions } from "@tanstack/react-query";
import { Option, Schema } from "effect";
import { LOOTLOG_APP_URL } from "@/config/app";

const CHANGELOG_FEED_STALE_TIME = 60 * 60 * 1000;

const entryFields = {
  id: Schema.String,
  date: Schema.String,
  surfaces: Schema.Array(Schema.String),
  title: Schema.String,
  summary: Schema.optionalKey(Schema.String),
  docs: Schema.optionalKey(Schema.String),
};

const decodeEntry = Schema.decodeUnknownOption(
  Schema.Union([
    Schema.Struct({
      ...entryFields,
      type: Schema.Literals(["feature", "improvement"]),
      highlight: Schema.optionalKey(Schema.Boolean),
    }),
    Schema.Struct({ ...entryFields, type: Schema.Literal("fix") }),
  ]),
);

const decodeEntries = Schema.decodeUnknownSync(Schema.Array(Schema.Unknown));

const isKnownSurface = Schema.is(Schema.Literals(CHANGELOG_SURFACES));

const fetchChangelogFeed = async (signal: AbortSignal) => {
  const response = await fetch(`${LOOTLOG_APP_URL}/changelog.json`, {
    credentials: "omit",
    signal,
  });

  if (!response.ok)
    throw new Error(`Changelog feed responded with ${response.status}`);

  return decodeEntries(await response.json()).flatMap(
    (entry): ChangelogItem[] =>
      Option.match(decodeEntry(entry), {
        onNone: () => [],
        onSome: (item) => [
          { ...item, surfaces: item.surfaces.filter(isKnownSurface) },
        ],
      }),
  );
};

export const changelogFeedQueryOptions = queryOptions({
  queryKey: ["changelog-feed"],
  queryFn: ({ signal }) => fetchChangelogFeed(signal),
  staleTime: CHANGELOG_FEED_STALE_TIME,
  gcTime: Infinity,
});
