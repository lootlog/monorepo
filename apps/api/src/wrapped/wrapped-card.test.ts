import { describe, expect, it } from "bun:test";
import {
  WRAPPED_TITLES,
  wrappedTitleDefaultStyle,
} from "@lootlog/domain/wrapped";
import { WRAPPED_STYLES } from "@lootlog/schema/wrapped";
import { Effect } from "effect";
import sharp from "sharp";
import type { UserWrappedPayload } from "#src/contracts/loots/wrapped-schemas";
import { fitHeadline, wrappedCardContent } from "./wrapped-card-content.js";
import { loadWrappedCardFonts } from "./wrapped-card-fonts.js";
import { renderWrappedCardSvg } from "./wrapped-card-svg.js";
import { makeWrappedCard } from "./wrapped-card.js";

const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71]);

const payload: UserWrappedPayload = {
  year: 2026,
  character: { name: "Żółć <Gęślą>", icon: null, world: "luvia" },
  loots: {
    total: 12843,
    unique: 0,
    heroic: 0,
    legends: 37,
    bestDay: null,
    bestMonth: null,
    luckyWeekday: null,
    luckyHour: null,
    firstLegend: null,
    lastLegend: null,
    richestFight: null,
    longestDrought: null,
    luckyNpc: null,
    luckyMap: null,
    legendsCaught: 0,
    legendsToOthers: 0,
    topTaker: null,
    rarestLegends: [],
    legendRank: null,
    lootlogLegends: 0,
    organizationLegendRank: null,
  },
  roster: { characterCount: 0, characters: [], forgotten: null, worlds: [] },
  kills: {
    trackedSince: null,
    total: 284519,
    byType: [],
    distinctNpcs: 0,
    months: [],
    recordDay: null,
    recordHour: null,
    longestMarathonHours: 0,
    longestDayStreak: 0,
    unluckiestNpc: null,
    topNpcs: [],
    characters: [],
  },
  people: { distinct: 0, crew: [], bestDuo: null },
  pvp: null,
  online: null,
};

const shared = {
  payload,
  title: "wanderer" as const,
  style: null,
  computedAt: new Date("2026-12-20T10:00:00.000Z"),
};

const uncached = {
  get: () => Effect.succeed(null),
  set: () => Effect.void,
};

describe("wrapped card", () => {
  it.each(WRAPPED_STYLES)(
    "draws the %s style as a link preview",
    async (style) => {
      const card = makeWrappedCard({
        read: () => Effect.succeed({ ...shared, style }),
        cache: uncached,
      });

      const image = await Effect.runPromise(card("token"));

      expect(await sharp(image).metadata()).toMatchObject({
        format: "png",
        width: 1200,
        height: 630,
      });
    },
  );

  it("draws the style of the title's family until the owner picks one", async () => {
    const picked = wrappedTitleDefaultStyle(shared.title);
    const other = WRAPPED_STYLES.find((style) => style !== picked) ?? picked;

    const unpicked = await renderWrappedCardSvg(shared);

    expect(unpicked).toBe(
      await renderWrappedCardSvg({ ...shared, style: picked }),
    );

    expect(unpicked).not.toBe(
      await renderWrappedCardSvg({ ...shared, style: other }),
    );
  });

  it.each(WRAPPED_STYLES)(
    "keeps markup in a character name out of the %s card",
    async (style) => {
      const svg = await renderWrappedCardSvg({
        ...shared,
        style,
        payload: {
          ...payload,
          character: {
            name: `"/><script>alert(1)</script><image href="x`,
            icon: null,
            world: `"><script>`,
          },
        },
      });

      expect(svg).not.toMatch(/script|alert|<image|<text/i);
    },
  );

  it("fits every title inside its box without breaking a word", async () => {
    const fonts = await loadWrappedCardFonts();
    const box = { width: 600, height: 200, maxSize: 240, leading: 1 };

    for (const title of WRAPPED_TITLES) {
      const { title: name } = wrappedCardContent(payload, title);

      for (const font of Object.values(fonts)) {
        const headline = fitHeadline(font, name, box);

        expect(headline.lines.join(" ")).toBe(name);

        for (const line of headline.lines) {
          expect(font.width(line, headline.size)).toBeLessThanOrEqual(
            box.width + 0.01,
          );
        }

        expect(headline.height).toBeLessThanOrEqual(box.height + 0.01);
      }
    }
  });

  it("still draws the card when the cache is unavailable", async () => {
    const card = makeWrappedCard({
      read: () => Effect.succeed(shared),
      cache: {
        get: () => Effect.fail("redis down"),
        set: () => Effect.fail("redis down"),
      },
    });

    const image = await Effect.runPromise(card("token"));

    expect(image.subarray(0, 4)).toEqual(PNG_SIGNATURE);
  });

  it("draws a recomputed year instead of serving the previous image", async () => {
    const stored = new Map<string, string>();
    let current = shared;

    const card = makeWrappedCard({
      read: () => Effect.succeed(current),
      cache: {
        get: (key) => Effect.succeed(stored.get(key) ?? null),
        set: (key, value) => Effect.sync(() => stored.set(key, value)),
      },
    });

    const first = await Effect.runPromise(card("token"));

    current = {
      ...shared,
      payload: { ...payload, loots: { ...payload.loots, total: 99999 } },
      computedAt: new Date("2026-12-21T10:00:00.000Z"),
    };

    const second = await Effect.runPromise(card("token"));

    expect(second.equals(first)).toBe(false);
    expect(await Effect.runPromise(card("token"))).toEqual(second);
  });
});
