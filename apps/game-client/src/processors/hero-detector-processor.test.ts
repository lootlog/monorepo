import { createCatchingConfig } from "@/test/lootlog-config-fixtures";
import { afterEach, beforeEach, expect, it, onTestFinished, vi } from "vitest";
import { waitFor } from "@testing-library/react";
import { configureApiClients } from "@lootlog/client/transport";
import { getGetUserLootlogConfigByAccountIdQueryKey } from "@lootlog/client/main";
import type { GameEvent } from "@lootlog/margonem/game-events";
import { decodeGameEvent } from "@/lib/margonem-runtime/decode-game-event";
import { queryClient } from "@/lib/query-client";
import { createHeroSighting } from "@/test/hero-sighting-fixtures";
import { useHeroSightingsStore } from "@/store/hero-sightings.store";
import { useWindowsStore } from "@/store/windows.store";
import { setTestRuntimeGame } from "@/test/test-runtime-window";
import { HeroDetectorProcessor } from "./hero-detector-processor";

const configKey = getGetUserLootlogConfigByAccountIdQueryKey({
  accountId: "202",
});

const NOW = Date.parse("2026-11-03T12:00:00Z");

const DETECTOR_ANSWER =
  "[b]Tepeyollotl (258b)[/b] grasuje w: Oztotl Tzacua p.2 - sala 2";

const systemChat = (
  ...msg: { id: number; msg: string; style?: number; ts: number }[]
): GameEvent => ({
  chat: { channels: { system: { archivedIds: [], msg } } },
});

const answer = (id: number, ageSeconds = 1) => ({
  id,
  msg: DETECTOR_ANSWER,
  style: 4,
  ts: NOW / 1000 - ageSeconds,
});

const sighting = createHeroSighting({
  firstSeenAt: "2026-11-03T11:59:59.000Z",
  lastSeenAt: "2026-11-03T11:59:59.000Z",
});

type SubmittedGuild = {
  guildId: string;
  guildName: string;
  sighting?: typeof sighting;
};

const createFixture = (
  catchingGuildIds = ["guild-1"],
  submittedGuilds: SubmittedGuild[] = [
    { guildId: "guild-1", guildName: "Guild", sighting },
  ],
) => {
  setTestRuntimeGame({
    world: "luvia",
    hero: { accountId: "202", characterId: "101" },
  });

  const requests: Request[] = [];

  onTestFinished(
    configureApiClients({
      main: {
        baseUrl: "https://api.example.test",
        fetch: (input, init) => {
          requests.push(new Request(input, init));

          return Promise.resolve(
            Response.json({ submittedGuilds, rejectedGuilds: [] }),
          );
        },
      },
    }),
  );
  queryClient.setQueryData(
    configKey,
    createCatchingConfig({ "101": catchingGuildIds }),
  );
  const processor = new HeroDetectorProcessor();

  return {
    requests,
    handle: (event: GameEvent) => processor.handle(event),
  };
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  queryClient.clear();
  useHeroSightingsStore.getState().dismissOwnDetection();
  useWindowsStore.getState().setOpen("hero-sightings", false);
});

afterEach(() => {
  vi.useRealTimers();
});

it("reports a fresh detector answer once with Margonem's answer time, then offers the claim", async () => {
  const fixture = createFixture();

  fixture.handle(systemChat(answer(501)));
  fixture.handle(systemChat(answer(501)));

  await waitFor(() => expect(fixture.requests).toHaveLength(1));
  const [request] = fixture.requests;

  expect(new URL(request?.url ?? "").pathname).toBe("/hero-sightings");
  expect(await request?.json()).toMatchObject({
    world: "luvia",
    accountId: "202",
    characterId: "101",
    actorCharacter: { characterId: "101" },
    hero: { name: "Tepeyollotl", lvl: 258, prof: "b" },
    state: "ROAMING",
    mapName: "Oztotl Tzacua p.2 - sala 2",
    observedAt: new Date(NOW - 1000).toISOString(),
  });
  await waitFor(() =>
    expect(useHeroSightingsStore.getState().ownDetection?.sightings).toEqual([
      sighting,
    ]),
  );
  expect(useWindowsStore.getState()["hero-sightings"].open).toBe(true);
  expect(fixture.requests.some((entry) => entry.url.includes("/claim"))).toBe(
    false,
  );
});

it("ignores chat history re-delivered after a login and other system messages", async () => {
  const fixture = createFixture();

  fixture.handle(
    systemChat(
      answer(502, 10 * 60),
      { ...answer(503), style: 1 },
      { id: 504, msg: "Podział łupów: nikt", style: 4, ts: NOW / 1000 },
    ),
  );
  fixture.handle(
    decodeGameEvent({
      chat: {
        channels: {
          system: {
            msg: [
              { ...answer(505), id: null },
              { ...answer(506), ts: null },
            ],
          },
        },
      },
    }),
  );
  fixture.handle(systemChat(answer(507)));

  await waitFor(() => expect(fixture.requests).not.toHaveLength(0));
  expect(fixture.requests).toHaveLength(1);
  expect(await fixture.requests[0]?.json()).toMatchObject({
    observedAt: new Date(NOW - 1000).toISOString(),
  });
});

it("sends nothing for a character whose catching list is known to be empty", async () => {
  const fixture = createFixture([]);

  fixture.handle(systemChat(answer(505)));
  queryClient.setQueryData(
    configKey,
    createCatchingConfig({ "101": ["guild-1"] }),
  );
  fixture.handle(systemChat(answer(508)));

  await waitFor(() => expect(fixture.requests).not.toHaveLength(0));
  expect(fixture.requests).toHaveLength(1);
});

it("offers the visible sightings when another Organization accepts the detection but hides the hero", async () => {
  const fixture = createFixture(
    ["guild-1", "guild-2"],
    [
      { guildId: "guild-1", guildName: "Guild", sighting },
      { guildId: "guild-2", guildName: "Hidden" },
    ],
  );

  fixture.handle(systemChat(answer(506)));
  await waitFor(() =>
    expect(useHeroSightingsStore.getState().ownDetection?.sightings).toEqual([
      sighting,
    ]),
  );

  expect(useWindowsStore.getState()["hero-sightings"].open).toBe(true);
});
