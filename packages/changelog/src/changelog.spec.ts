import { expect, test } from "bun:test";
import {
  filterChangelog,
  getUnreadIds,
  groupChangelogByWeek,
  markSeen,
  type ChangelogEntry,
  type ChangelogItem,
} from "./changelog.js";

const item = (
  id: string,
  date: string,
  rest: Partial<ChangelogItem> = {},
): ChangelogItem => ({
  id,
  date,
  type: "improvement",
  surfaces: ["web"],
  title: id,
  ...rest,
});

test("a Sunday closes its week and the next Monday opens a new one", () => {
  const weeks = groupChangelogByWeek([
    item("sunday", "2026-11-15"),
    item("monday", "2026-11-16"),
    item("fix", "2026-11-17", { type: "fix" }),
    item("feature", "2026-11-16", { type: "feature" }),
    item("tuesday", "2026-11-17"),
    item("highlight", "2026-11-16", { type: "feature", highlight: true }),
  ]);

  expect(
    weeks.map((week) => ({
      weekStart: week.weekStart,
      entries: week.entries.map((entry) => entry.id),
      fixes: week.fixes.map((fix) => fix.id),
    })),
  ).toEqual([
    {
      weekStart: "2026-11-16",
      entries: ["tuesday", "highlight", "feature", "monday"],
      fixes: ["fix"],
    },
    { weekStart: "2026-11-09", entries: ["sunday"], fixes: [] },
  ]);
});

test("a new player gets no backlog; a returning one gets every feature and improvement shipped since", () => {
  const items = [
    item("old", "2026-11-01", { type: "feature" }),
    item("new", "2026-11-18", { type: "feature" }),
    item("tweak", "2026-11-18"),
    item("fix", "2026-11-18", { type: "fix" }),
  ];

  expect(getUnreadIds(items, null)).toEqual([]);
  expect(getUnreadIds(items, ["old"])).toEqual(["new", "tweak"]);
});

test("opening the list in an older build keeps what a newer build marked seen", () => {
  const olderBuild = [item("old", "2026-11-01")];

  expect(markSeen(olderBuild, ["old", "newer"])).toEqual(["old", "newer"]);
  expect(markSeen(olderBuild, null)).toEqual(["old"]);
});

test("renamed Guild entries stay read after an upgrade", () => {
  const previous = "2026-12-11-organization-announcements";
  const current = "2026-12-11-guild-announcements";
  const entries = [item(current, "2026-12-11")];

  expect(getUnreadIds(entries, [previous])).toEqual([]);
  expect(markSeen(entries, [previous])).toEqual([current]);
});

test("a filter keeps an entry met on any chosen surface and narrows by type", () => {
  const items = [
    item("both", "2026-11-18", { surfaces: ["game-client", "web"] }),
    item("wiki", "2026-11-18", { surfaces: ["wiki"] }),
    item("web-fix", "2026-11-18", { type: "fix", title: "Lista WALK" }),
  ];

  const ids = (filters: Parameters<typeof filterChangelog>[1]) =>
    filterChangelog(items, filters).map((entry) => entry.id);

  expect(ids({ surfaces: ["web"], types: [], search: "" })).toEqual([
    "both",
    "web-fix",
  ]);
  expect(ids({ surfaces: ["web"], types: ["fix"], search: "" })).toEqual([
    "web-fix",
  ]);
  expect(ids({ surfaces: [], types: [], search: " walk " })).toEqual([
    "web-fix",
  ]);
});

test("every changelog guide link names a published docs page", async () => {
  const pages = Array.from(
    new Bun.Glob("*.mdx").scanSync(
      `${import.meta.dir}/../../../apps/docs/content/docs`,
    ),
  );

  for (const file of new Bun.Glob("entries/*.ts").scanSync(import.meta.dir)) {
    const { default: entry }: { default: ChangelogEntry } = await import(
      `./${file}`
    );

    if (entry.docs !== undefined) {
      expect(pages, file).toContain(`${entry.docs}.mdx`);
    }
  }
});
