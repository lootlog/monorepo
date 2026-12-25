// @vitest-environment happy-dom
import type { GameEvent } from "@lootlog/margonem/game-events";
import { beforeEach, describe, expect, it } from "vitest";
import { setTestRuntimeGame } from "@/test/test-runtime-window";
import { useCharacterBuildStore } from "@/store/character-build.store";
import recording from "./character-build.fixture.json";
import { parseRuntimeFacts } from "./runtime-event-parser";
import { RuntimeStateProjection } from "./runtime-state-projection";
import type { RuntimeEventEnvelope } from "./runtime.types";

const envelope = (
  event: GameEvent,
  observedAt: number,
): RuntimeEventEnvelope => ({
  facts: parseRuntimeFacts(event),
  ingress: {
    game: null,
    intent: null,
    npcsById: {},
    othersById: {},
  },
  observedAt,
  raw: event,
  sequence: 1,
});

const LEARNED_SKILLS = {
  "15": 10,
  "61": 10,
  "68": 10,
  "89": 10,
  "90": 5,
  "102": 1,
  "103": 10,
  "105": 10,
  "106": 1,
  "119": 10,
  "120": 1,
  "168": 10,
  "192": 10,
  "194": 10,
  "215": 10,
  "226": 1,
  "231": 10,
  "233": 1,
  "239": 10,
  "240": 10,
  "242": 10,
  "243": 10,
  "244": 10,
  "248": 10,
  "254": 10,
  "255": 10,
  "257": 10,
  "261": 10,
  "263": 10,
  "268": 5,
  "270": 1,
  "274": 10,
  "275": 10,
  "303": 10,
};

const buildOf = (accountId: string, characterId: string) =>
  useCharacterBuildStore.getState().characters[`${accountId}:${characterId}`];

describe("character build capture", () => {
  beforeEach(() => {
    useCharacterBuildStore.setState({ characters: {} });
    setTestRuntimeGame({ hero: { accountId: "202", characterId: "101" } });
  });

  it("remembers the learned skills and battle mastery the skills window received", () => {
    const projection = new RuntimeStateProjection();

    projection.apply(envelope(recording.skillshop, 1_000));
    projection.apply(envelope(recording.skills, 2_000));

    expect(buildOf("202", "101")).toEqual({
      skills: { ranks: LEARNED_SKILLS, capturedAt: 1_000 },
      mastery: {
        actions: [89, 244, 239, 68, 105, 231, 239, 68, 192],
        repeat: true,
        capturedAt: 2_000,
      },
    });
  });

  it("keeps each character's capture apart and survives an unreadable mastery packet", () => {
    const projection = new RuntimeStateProjection();

    projection.apply(envelope(recording.skills, 2_000));
    projection.apply(envelope({ battleskills: { list: 0, rpt: 0 } }, 3_000));

    setTestRuntimeGame({ hero: { accountId: "202", characterId: "777" } });
    projection.apply(envelope(recording.skillshop, 4_000));

    expect(buildOf("202", "101")?.mastery?.capturedAt).toBe(2_000);
    expect(buildOf("202", "101")?.skills).toBeUndefined();
    expect(buildOf("202", "777")?.skills?.capturedAt).toBe(4_000);
    expect(buildOf("202", "777")?.mastery).toBeUndefined();
  });
});
