import { useBattleSummaryStore } from "@/store/battle-summary.store";
import { useWindowsStore } from "@/store/windows.store";
import { afterEach, expect, it, onTestFinished, vi } from "vitest";
import { waitFor } from "@testing-library/react";
import type { GameEvent, W } from "@lootlog/margonem/game-events";
import {
  useBattleStore,
  MAX_BATTLE_CAPTURE_BYTES,
} from "@/store/game-store/battle.store";
import { useBattlePanelStore } from "@/store/battle-panel.store";
import { createBattleTest, createBattleWarrior } from "./battle-test-fixtures";
import {
  BattleEventProcessor,
  MATCH_SUMMARY_WAIT_MS,
} from "./battle-event-processor";
import { decodeGameEvent } from "@/lib/margonem-runtime/decode-game-event";
import { EventDispatcher } from "@/lib/event-dispatcher";
import { testRuntimeWindow } from "@/test/test-runtime-window";
import { useNpcsStore } from "@/store/npcs.store";
import { useLogsStore } from "@/store/logs.store";
import { useSubmissionFeedbackStore } from "@/store/game-store/submission-feedback.store";

const pvpStart = (moves = ["start"]): GameEvent => ({
  f: {
    init: "1",
    m: moves,
    w: { "111": createBattleWarrior(111), "222": createBattleWarrior(222) },
  },
});

const end: GameEvent = { f: { endBattle: 1, m: ["end"] } };

afterEach(() => {
  vi.restoreAllMocks();
  useSubmissionFeedbackStore.setState({ latest: null });
});

it("ignores nonbattle packets and publishes combined initialization/warriors in one transaction", async () => {
  createBattleTest();
  const processor = new BattleEventProcessor();
  await processor.handle({});
  expect(useBattleStore.getState().battleState).toBe("idle");
  const changes = vi.fn<Parameters<typeof useBattleStore.subscribe>[0]>();
  const unsubscribe = useBattleStore.subscribe(changes);

  try {
    await processor.handle(pvpStart());
    expect(changes).toHaveBeenCalledOnce();
    expect(useBattleStore.getState().battleState).toBe("in-battle");
    expect(useBattleStore.getState().battleWarriors["111"]?.name).toBe(
      "Player 111",
    );
    expect(useBattleStore.getState().events).toHaveLength(1);
  } finally {
    unsubscribe();
  }
});

it("does not send PvP battles when collection is disabled", async () => {
  const fixture = createBattleTest();
  useBattlePanelStore.setState({ isBattleCollectionEnabled: false });
  const processor = new BattleEventProcessor();
  await processor.handle(pvpStart());
  await processor.handle(end);
  expect(useBattleStore.getState().events).toEqual([]);
  expect(fixture.battles()).toHaveLength(0);
});

const heroDuel = (moves: string[]): GameEvent => ({
  f: {
    init: "1",
    m: moves,
    w: {
      "12345": createBattleWarrior(12345, { team: 1 }),
      "222": createBattleWarrior(222),
    },
  },
});

const wearMainWeapon = (itemId: number) => {
  testRuntimeWindow.Engine = {
    heroEquipment: {
      getItemBySt: (st: number) => (st === 5 ? { id: itemId, st } : false),
    },
  };
  onTestFinished(() => {
    delete testRuntimeWindow.Engine;
  });
};

const weaponKills = (requests: Request[]) =>
  requests.filter(
    (request) => new URL(request.url).pathname === "/weapon-kills",
  );

it("records the hero's finishing blow with the worn weapon even when battles are not collected", async () => {
  const fixture = createBattleTest();
  useBattlePanelStore.setState({ isBattleCollectionEnabled: false });
  wearMainWeapon(987654);
  const processor = new BattleEventProcessor();
  await processor.handle(heroDuel(["12345=100;222=0;+dmg=900;-dmg=900"]));
  await processor.handle(end);

  await waitFor(() => expect(weaponKills(fixture.requests)).toHaveLength(1));
  expect(fixture.battles()).toHaveLength(0);
  const submission = await weaponKills(fixture.requests)[0]?.json();

  expect(submission).toMatchObject({
    characterId: "12345",
    world: "luvia",
    accountId: "67890",
    weaponItemId: "987654",
    events: [
      { f: { m: ["12345=100;222=0;+dmg=900;-dmg=900"] } },
      { f: { m: ["end"], endBattle: 1 } },
    ],
  });
});

it("sends no weapon kills when the hero dealt no finishing blow", async () => {
  const fixture = createBattleTest();
  wearMainWeapon(987654);
  const processor = new BattleEventProcessor();
  await processor.handle(heroDuel(["222=100;12345=0;+dmg=900;-dmg=900"]));
  await processor.handle(end);

  await waitFor(() => expect(fixture.battles()).toHaveLength(1));
  expect(weaponKills(fixture.requests)).toHaveLength(0);
});

it("never submits a partial battle after the capture budget overflows", async () => {
  const fixture = createBattleTest();
  const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
  const processor = new BattleEventProcessor();
  await processor.handle(pvpStart(["x".repeat(MAX_BATTLE_CAPTURE_BYTES + 1)]));
  await processor.handle(end);
  expect(fixture.battles()).toHaveLength(0);
  expect(warning).toHaveBeenCalled();
});

it("submits actual mapped PvP events with stable identity and clears finished state", async () => {
  const fixture = createBattleTest();
  const processor = new BattleEventProcessor();
  await processor.handle(pvpStart());
  await processor.handle(end);
  expect(fixture.battles()).toHaveLength(1);
  expect(fixture.kills()).toHaveLength(0);
  expect(await fixture.battles()[0]?.json()).toMatchObject({
    accountId: "67890",
    characterId: "12345",
    world: "luvia",
    submissionId: expect.stringMatching(/^[a-f0-9]{64}$/),
    events: [
      {
        f: {
          m: ["start"],
          init: "1",
          w: {
            "111": { name: "Player 111", team: 1 },
            "222": { name: "Player 222", team: 2 },
          },
        },
      },
      { f: { m: ["end"], endBattle: 1 } },
    ],
  });
  expect(useBattleStore.getState().battleState).toBe("idle");
  expect(useBattleStore.getState().events).toEqual([]);
});

it("submits the capture when the dead player closes a battle that goes on", async () => {
  const fixture = createBattleTest();
  const processor = new BattleEventProcessor();
  await processor.handle(pvpStart());
  await processor.handle({ f: { m: ["hero-dies"] } });
  await processor.handle({ f: { close: 1 } });

  expect(fixture.battles()).toHaveLength(1);
  const submission = await fixture.battles()[0]?.json();
  expect(submission.events).toHaveLength(3);
  expect(
    submission.events.some(
      (event: { f: { endBattle?: number } }) => event.f.endBattle,
    ),
  ).toBe(false);
  expect(useBattleStore.getState().battleState).toBe("idle");
  expect(useBattleStore.getState().events).toEqual([]);
});

it("does not resubmit or record a kill when the player closes a finished battle", async () => {
  const fixture = createBattleTest();
  const processor = new BattleEventProcessor();
  await processor.handle(pvpStart());
  await processor.handle(end);
  await processor.handle({ f: { close: 1 } });
  expect(fixture.battles()).toHaveLength(1);

  await processor.handle({
    f: {
      init: "1",
      w: {
        "111": createBattleWarrior(111),
        "-100": createBattleWarrior(-100),
      },
    },
  });
  await processor.handle({ f: { close: 1 } });
  expect(fixture.kills()).toHaveLength(0);
});

it("stops capturing once an NPC joins and never submits that battle", async () => {
  const fixture = createBattleTest();
  const processor = new BattleEventProcessor();
  await processor.handle(pvpStart());
  expect(useBattleStore.getState().getCaptureSnapshot().events).toHaveLength(1);

  await processor.handle({
    f: { m: ["npc-joins"], w: { "-100": createBattleWarrior(-100) } },
  });
  await processor.handle({ f: { m: ["later-turn"] } });

  expect(useBattleStore.getState().getCaptureSnapshot()).toMatchObject({
    bytes: 0,
    events: [],
    turns: [],
  });

  await processor.handle(end);
  expect(fixture.battles()).toHaveLength(0);
  expect(fixture.kills()).toHaveLength(1);
});

it("does not submit a one-team battle", async () => {
  const fixture = createBattleTest();
  const processor = new BattleEventProcessor();
  await processor.handle({
    f: { init: "1", m: ["start"], w: { "111": createBattleWarrior(111) } },
  });
  await processor.handle(end);
  expect(fixture.requests).toHaveLength(0);
});

it.each([
  { weight: 9, tracked: false },
  { weight: 10, tracked: true },
  { weight: 101, tracked: true },
])(
  "tracks dead NPC weight $weight only when eligible",
  async ({ weight, tracked }) => {
    const fixture = createBattleTest();
    const processor = new BattleEventProcessor();
    await processor.handle({
      f: {
        init: "1",
        w: {
          "111": createBattleWarrior(111),
          "-100": createBattleWarrior(-100, { wt: weight }),
        },
      },
    });
    await processor.handle(end);
    expect(fixture.kills()).toHaveLength(tracked ? 1 : 0);
    expect(fixture.battles()).toHaveLength(0);
  },
);

it("records only the highest-weight defeated NPC", async () => {
  const fixture = createBattleTest();
  const processor = new BattleEventProcessor();
  await processor.handle({
    f: {
      init: "1",
      w: {
        "-100": createBattleWarrior(-100, { wt: 85 }),
        "-200": createBattleWarrior(-200, { wt: 101, name: "Titan" }),
      },
    },
  });
  await processor.handle(end);
  expect(fixture.kills()).toHaveLength(1);
  expect(await fixture.kills()[0]?.json()).toMatchObject({
    world: "luvia",
    characterId: "12345",
    accountId: "67890",
    character: { name: "TestPlayer", lvl: 500, icon: "player.gif" },
    npc: { id: -200, name: "Titan", wt: 101 },
  });
  await waitFor(() =>
    expect(useSubmissionFeedbackStore.getState().latest).toMatchObject({
      kind: "kill",
      outcome: "logged",
    }),
  );
});

it("reports the party with who survived, which decides the loot rolls", async () => {
  const fixture = createBattleTest();
  const processor = new BattleEventProcessor();
  await processor.handle({
    f: {
      init: "1",
      w: {
        "111": createBattleWarrior(111),
        "112": createBattleWarrior(112, { prof: "m", lvl: 280, hpp: 0 }),
        "-100": createBattleWarrior(-100),
      },
    },
  });
  await processor.handle(end);

  expect(await fixture.kills()[0]?.json()).toMatchObject({
    party: [
      { prof: "w", lvl: 300, alive: true },
      { prof: "m", lvl: 280, alive: false },
    ],
  });
});

it("records an event hero with the template flag the map observed", async () => {
  const fixture = createBattleTest();
  useNpcsStore.getState().replaceNpcs([
    {
      icon: "hev/h26-h4-nosferatu.gif",
      id: 415784,
      isHeroFromEvent: true,
      level: 243,
      name: "Nosferatu",
      profession: "h",
      templateId: 310779,
      type: 2,
      weight: 82,
      x: 17,
      y: 32,
    },
  ]);
  onTestFinished(() => useNpcsStore.getState().clearNpcs());

  const processor = new BattleEventProcessor();
  await processor.handle({
    f: {
      init: "1",
      w: {
        "111": createBattleWarrior(111),
        "-415784": createBattleWarrior(-415784, {
          originalId: 415784,
          name: "Nosferatu",
          wt: 82,
          icon: "hev/h26-h4-nosferatu.gif",
        }),
      },
    },
  });
  await processor.handle(end);

  expect(fixture.kills()).toHaveLength(1);
  expect(await fixture.kills()[0]?.json()).toMatchObject({
    npc: { name: "Nosferatu", wt: 82, isHeroFromEvent: true },
  });
});

it("places a hero from a battle it did not see start on the current map", async () => {
  createBattleTest();

  const negthotep = (x: number, y: number) => ({
    icon: "her/negthotep.gif",
    id: 189044,
    level: 271,
    name: "Negthotep Czarny Kapłan",
    profession: "h",
    templateId: 189044,
    type: 2,
    weight: 100,
    x,
    y,
  });

  const heroWarriors = {
    "111": createBattleWarrior(111),
    "-189044": createBattleWarrior(-189044, { originalId: 189044 }),
  };

  onTestFinished(() => useNpcsStore.getState().clearNpcs());

  const processor = new BattleEventProcessor();
  useNpcsStore.getState().replaceNpcs([negthotep(72, 16)], true);
  await processor.handle({ f: { init: "1", w: heroWarriors } });
  await processor.handle(end);

  useNpcsStore.getState().replaceNpcs([negthotep(3, 7)], true);
  await processor.handle({ f: { w: heroWarriors } });

  expect(
    useBattleStore.getState().battleWarriors["-189044"]?.mapNpc,
  ).toMatchObject({ x: 3, y: 7 });
});

it.each(["alive", "legacy-percent", "nested-current", "malformed"] as const)(
  "handles the %s NPC health representation",
  async (kind) => {
    const fixture = createBattleTest();
    const warrior: W[string] = createBattleWarrior(-100, { hpp: 100 });

    if (kind === "legacy-percent") {
      warrior.hpp = "0.00";
    } else if (kind === "nested-current") {
      delete warrior.hpp;
      warrior.hp = { cur: "0" };
    } else if (kind === "malformed") {
      warrior.hpp = "not hp";
      warrior.hp = { cur: "invalid" };
    }

    const processor = new BattleEventProcessor();
    await processor.handle({ f: { init: "1", w: { "-100": warrior } } });
    await processor.handle(end);
    expect(fixture.kills()).toHaveLength(
      kind === "legacy-percent" || kind === "nested-current" ? 1 : 0,
    );
  },
);

it("preserves distinct packets sharing an event id", async () => {
  const fixture = createBattleTest();
  const processor = new BattleEventProcessor();
  await processor.handle({ ...pvpStart(), ev: 77 });
  await processor.handle({
    ev: 77,
    f: { m: ["middle"], w: { "111": { hpp: 30 } } },
  });
  expect(useBattleStore.getState().battleWarriors["111"]).toMatchObject({
    name: "Player 111",
    hpp: 30,
  });
  await processor.handle({ ...end, ev: 78 });
  const submission = await fixture.battles()[0]?.json();
  expect(submission).not.toHaveProperty("events.1.f.w");
  expect(submission).toMatchObject({
    events: [
      { ev: 77, f: { m: ["start"] } },
      { ev: 77, f: { m: ["middle"] } },
      { ev: 78, f: { m: ["end"] } },
    ],
  });
});

it("submits incremental and compact replays only once using the actual digest", async () => {
  const fixture = createBattleTest();
  const processor = new BattleEventProcessor();
  await processor.handle({ ...pvpStart(), ev: 1 });
  await processor.handle({ ev: 2, f: { m: ["middle"] } });
  await processor.handle({ ...end, ev: 3 });
  await processor.handle({
    ev: 4,
    f: {
      ...pvpStart().f,
      init: "1",
      endBattle: 1,
      m: ["start", "middle", "end"],
    },
  });
  expect(fixture.battles()).toHaveLength(1);
});

const deferNextDigest = () => {
  const actual = crypto.subtle.digest.bind(crypto.subtle);
  const pending = Promise.withResolvers<void>();
  vi.spyOn(crypto.subtle, "digest").mockImplementationOnce((...args) =>
    pending.promise.then(() => actual(...args)),
  );

  return { release: async () => pending.resolve() };
};

it("finishes a common fight without a submission and accepts its loot only once", async () => {
  const fixture = createBattleTest();
  const processor = new BattleEventProcessor();
  await processor.handle({
    f: {
      init: "1",
      w: {
        "111": createBattleWarrior(111),
        "-1": createBattleWarrior(-1, { wt: 0, hpp: 100 }),
      },
    },
  });
  await processor.handle(
    decodeGameEvent({
      f: { endBattle: 1, w: { "-1": { hp: { hpp: 0 }, prof: 0 } } },
    }),
  );

  const battle = useBattleStore.getState();
  expect(battle.battleState).toBe("idle");
  expect(battle.battleWarriors["-1"]).toMatchObject({ prof: "w", hpp: 0 });
  expect(battle.claimBattleLoot(Date.now())?.battleWarriors).toEqual(
    battle.battleWarriors,
  );
  expect(battle.claimBattleLoot(Date.now())).toBeNull();
  expect(fixture.requests).toHaveLength(0);
});

it("keeps the final kill when another warrior is invalid and a health patch has bad metadata", async () => {
  const fixture = createBattleTest();
  const processor = new BattleEventProcessor();
  await processor.handle(
    decodeGameEvent({
      f: {
        init: 1,
        auto: 0,
        w: {
          "-1": createBattleWarrior(-1, { wt: 0 }),
          "-100": createBattleWarrior(-100, { hpp: 100 }),
        },
      },
    }),
  );
  expect(useBattleStore.getState().battleState).toBe("in-battle");

  await processor.handle(
    decodeGameEvent({
      f: {
        endBattle: 1,
        w: { "111": null, "-100": { hp: { hpp: 0 }, prof: null } },
      },
    }),
  );

  expect(useBattleStore.getState().battleState).toBe("idle");
  expect(fixture.kills()).toHaveLength(1);
  expect(await fixture.kills()[0]?.json()).toMatchObject({ npc: { id: -100 } });
});

it("publishes final warriors before submitting the kill", async () => {
  const fixture = createBattleTest();
  const processor = new BattleEventProcessor();
  await processor.handle({
    f: { init: "1", w: { "-100": createBattleWarrior(-100, { hpp: 100 }) } },
  });

  const finalization = processor.handle({
    f: { endBattle: 1, w: { "-100": createBattleWarrior(-100, { hpp: 0 }) } },
  });

  expect(useBattleStore.getState().battleWarriors["-100"]?.hpp).toBe(0);
  expect(useBattleStore.getState().battleState).toBe("idle");
  expect(useBattleStore.getState().events).toEqual([]);
  await finalization;
  expect(fixture.kills()).toHaveLength(1);
});

it("submits one immutable snapshot while digest computation is pending", async () => {
  const fixture = createBattleTest();
  const processor = new BattleEventProcessor();
  const start = pvpStart();
  await processor.handle(start);
  const digest = deferNextDigest();
  const finalization = processor.handle(end);
  await processor.handle({ f: { m: ["late-turn"] } });
  await processor.handle(end);
  await digest.release();
  await finalization;
  expect(fixture.battles()).toHaveLength(1);
  expect(await fixture.battles()[0]?.json()).toMatchObject({
    events: [{ f: { m: ["start"] } }, { f: { m: ["end"] } }],
  });
});

it("submits a completed kill without overwriting the next battle", async () => {
  const fixture = createBattleTest();
  const processor = new BattleEventProcessor();
  await processor.handle({
    f: { init: "1", w: { "-100": createBattleWarrior(-100) } },
  });
  const finalization = processor.handle(end);
  await processor.handle(pvpStart(["new"]));
  await finalization;
  expect(useBattleStore.getState().battleState).toBe("in-battle");
  expect(useBattleStore.getState().events).toMatchObject([
    { f: { m: ["new"] } },
  ]);
  expect(fixture.kills()).toHaveLength(1);
  expect(await fixture.kills()[0]?.json()).toMatchObject({ npc: { id: -100 } });
});

it("submits both PvP battles when the dispatcher receives consecutive fights without waiting", async () => {
  const fixture = createBattleTest();
  const dispatcher = new EventDispatcher();
  dispatcher.handleEvent(pvpStart(["first"]));
  dispatcher.handleEvent(end);
  dispatcher.handleEvent(pvpStart(["second"]));
  dispatcher.handleEvent(end);

  expect(useBattleStore.getState().battleState).toBe("idle");
  expect(useBattleStore.getState().events).toEqual([]);
  await waitFor(() => expect(fixture.battles()).toHaveLength(2));

  const payloads = await Promise.all(
    fixture.battles().map((request) => request.json()),
  );

  expect(payloads).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        events: [
          expect.objectContaining({
            f: expect.objectContaining({ m: ["first"] }),
          }),
          expect.objectContaining({
            f: expect.objectContaining({ m: ["end"] }),
          }),
        ],
      }),
      expect.objectContaining({
        events: [
          expect.objectContaining({
            f: expect.objectContaining({ m: ["second"] }),
          }),
          expect.objectContaining({
            f: expect.objectContaining({ m: ["end"] }),
          }),
        ],
      }),
    ]),
  );
});

it("deduplicates a compact replay while the original PvP submission is still hashing", async () => {
  const fixture = createBattleTest();
  const processor = new BattleEventProcessor();
  await processor.handle(pvpStart());
  const digest = deferNextDigest();
  const finalization = processor.handle(end);
  await processor.handle({
    f: { ...pvpStart().f, endBattle: 1, m: ["start", "end"] },
  });
  await digest.release();
  await finalization;

  expect(fixture.battles()).toHaveLength(1);
  expect(useBattleStore.getState().battleState).toBe("idle");
  expect(useBattleStore.getState().events).toEqual([]);
});

it("submits a completed PvP capture after a subsequent NPC battle has finished", async () => {
  const fixture = createBattleTest();
  const processor = new BattleEventProcessor();
  await processor.handle(pvpStart());
  const digest = deferNextDigest();
  const finalization = processor.handle(end);
  await processor.handle({
    f: { init: "1", w: { "-100": createBattleWarrior(-100) } },
  });
  await processor.handle(end);
  expect(fixture.kills()).toHaveLength(1);

  await digest.release();
  await finalization;
  expect(fixture.battles()).toHaveLength(1);
  expect(await fixture.battles()[0]?.json()).toMatchObject({
    events: [{ f: { m: ["start"] } }, { f: { m: ["end"] } }],
  });
  expect(useBattleStore.getState().battleState).toBe("idle");
  expect(useBattleStore.getState().battleWarriors["-100"]?.name).toBe("Boss");
  expect(useBattleStore.getState().events).toEqual([]);
});

it("releases completed state after a digest failure and allows its compact replay to recover", async () => {
  const fixture = createBattleTest();
  const processor = new BattleEventProcessor();
  await processor.handle(pvpStart());
  vi.spyOn(crypto.subtle, "digest").mockRejectedValueOnce(
    new Error("digest failed"),
  );
  await expect(processor.handle(end)).rejects.toThrow("digest failed");

  expect(useBattleStore.getState().battleState).toBe("idle");
  expect(useBattleStore.getState().events).toEqual([]);
  await processor.handle({
    f: { ...pvpStart().f, endBattle: 1, m: ["start", "end"] },
  });
  expect(fixture.battles()).toHaveLength(1);
});

it.each([
  { kind: "battle", feedback: null },
  { kind: "kill", feedback: { sequence: 1, kind: "kill", outcome: "failed" } },
] as const)("reports a $kind HTTP failure", async ({ kind, feedback }) => {
  const fixture = createBattleTest();
  fixture.fail();
  const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
  const processor = new BattleEventProcessor();

  const warriors: W =
    kind === "battle"
      ? { "111": createBattleWarrior(111), "222": createBattleWarrior(222) }
      : { "-100": createBattleWarrior(-100) };

  await processor.handle({ f: { init: "1", m: ["start"], w: warriors } });
  await processor.handle(end);
  await waitFor(() =>
    expect(warning).toHaveBeenCalledWith(
      `[BattleEventProcessor] Failed to create ${kind}:`,
      expect.any(Error),
    ),
  );
  expect(fixture.requests).toHaveLength(1);
  expect(useSubmissionFeedbackStore.getState().latest).toEqual(feedback);
});

const repeatOfPvpBattle: GameEvent = {
  f: { ...pvpStart().f, endBattle: 1, m: ["start", "end"] },
};

it("never resubmits a repeated battle, however late or after a page reload", async () => {
  const fixture = createBattleTest();
  vi.useFakeTimers({ toFake: ["Date"] });
  onTestFinished(() => {
    vi.useRealTimers();
  });
  const processor = new BattleEventProcessor();
  await processor.handle(pvpStart());
  await processor.handle(end);

  vi.setSystemTime(Date.now() + 60 * 60_000);
  await processor.handle(repeatOfPvpBattle);
  await new BattleEventProcessor().handle(repeatOfPvpBattle);

  expect(fixture.battles()).toHaveLength(1);
});

it.each(["none", "claim", "release"] as const)(
  "only resends a repeated battle after transit failure (storage write failure: %s)",
  async (failure) => {
    const fixture = createBattleTest();
    fixture.fail(503);
    vi.useFakeTimers();
    onTestFinished(() => {
      vi.useRealTimers();
    });
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const write = vi.spyOn(sessionStorage, "setItem");

    const quotaExceeded = () => {
      throw new DOMException("Storage full", "QuotaExceededError");
    };

    const processor = new BattleEventProcessor();

    if (failure === "claim") write.mockImplementationOnce(quotaExceeded);
    await processor.handle(pvpStart());
    await processor.handle(end);
    await processor.handle(repeatOfPvpBattle);
    expect(fixture.battles()).toHaveLength(1);

    if (failure === "release") write.mockImplementationOnce(quotaExceeded);
    await vi.runAllTimersAsync();
    expect(fixture.battles()).toHaveLength(3);

    fixture.fail(201);
    await processor.handle(repeatOfPvpBattle);
    await processor.handle(repeatOfPvpBattle);
    expect(fixture.battles()).toHaveLength(4);
  },
);

it("does not resend a battle the server rejected", async () => {
  const fixture = createBattleTest();
  fixture.fail(400);
  const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
  const processor = new BattleEventProcessor();
  await processor.handle(pvpStart());
  await processor.handle(end);
  await waitFor(() => expect(warning).toHaveBeenCalled());

  await processor.handle(repeatOfPvpBattle);
  expect(fixture.battles()).toHaveLength(1);
});

it("ignores an end packet while no battle is active", async () => {
  const fixture = createBattleTest();
  await new BattleEventProcessor().handle(end);
  expect(fixture.requests).toHaveLength(0);
});

const eliteBattleStart = (): GameEvent => ({
  f: {
    init: "1",
    w: {
      "12345": createBattleWarrior(12345),
      "-100": createBattleWarrior(-100, { hpp: 100, wt: 25 }),
    },
  },
});

const skippedKills = () =>
  useLogsStore
    .getState()
    .actions.filter(
      (action) =>
        action.actionType === "create_kill" && action.status === "skipped",
    )
    .map((action) => action.details);

it("explains a kill that was not sent because the player left the elite battle", async () => {
  const fixture = createBattleTest();
  useLogsStore.getState().clearActions();
  const processor = new BattleEventProcessor();
  await processor.handle(eliteBattleStart());
  await processor.handle({ f: { close: 1 } });

  expect(fixture.kills()).toHaveLength(0);
  expect(skippedKills()).toEqual([{ reason: "left-battle" }]);
});

it("explains an elite battle that began before Lootlog saw it, once", async () => {
  const fixture = createBattleTest();
  useLogsStore.getState().clearActions();
  const processor = new BattleEventProcessor();

  const unseenEnd: GameEvent = {
    f: { endBattle: 1, w: { "-100": createBattleWarrior(-100, { wt: 25 }) } },
  };

  await processor.handle(unseenEnd);
  expect(fixture.kills()).toHaveLength(0);
  expect(skippedKills()).toEqual([{ reason: "battle-start-not-seen" }]);

  await processor.handle(eliteBattleStart());
  await processor.handle(unseenEnd);
  await processor.handle(unseenEnd);
  expect(fixture.kills()).toHaveLength(1);
  expect(skippedKills()).toHaveLength(1);
});

it("submits a battle whose final packet was replaced by the start of the next one", async () => {
  useBattleSummaryStore.setState(useBattleSummaryStore.getInitialState());
  const message = vi.fn();
  vi.stubGlobal("message", message);
  onTestFinished(() => {
    vi.unstubAllGlobals();
  });
  const fixture = createBattleTest();
  const processor = new BattleEventProcessor();
  await processor.handle(pvpStart(["first"]));
  await processor.handle({ f: { m: ["first-winner"] } });
  await processor.handle(pvpStart(["second"]));
  await waitFor(() =>
    expect(useBattleSummaryStore.getState().history).toHaveLength(1),
  );
  expect(useWindowsStore.getState()["battle-summary"].open).toBe(false);
  expect(message).toHaveBeenCalledExactlyOnceWith("Walka została dodana");
  await processor.handle(end);
  await waitFor(() =>
    expect(useWindowsStore.getState()["battle-summary"].open).toBe(true),
  );
  expect(message).toHaveBeenCalledOnce();
  await processor.handle(pvpStart(["third"]));
  expect(useWindowsStore.getState()["battle-summary"].open).toBe(false);

  const submissions = await Promise.all(
    fixture.battles().map((request) => request.json()),
  );

  expect(
    submissions.map((submission) =>
      submission.events.flatMap((event: { f: { m?: string[] } }) => event.f.m),
    ),
  ).toEqual([
    ["first", "first-winner"],
    ["second", "end"],
  ]);
});

it("keeps one battle when Margonem sends it again from its start", async () => {
  const fixture = createBattleTest();
  const processor = new BattleEventProcessor();
  await processor.handle(pvpStart(["first"]));
  await processor.handle({ f: { m: ["second"] } });
  await processor.handle(pvpStart(["first", "second", "third"]));
  await processor.handle(end);

  expect(fixture.battles()).toHaveLength(1);
  const submission = await fixture.battles()[0]?.json();
  expect(
    submission.events.flatMap((event: { f: { m?: string[] } }) => event.f.m),
  ).toEqual(["first", "second", "third", "end"]);
});

it("records the kill of a battle interrupted by the next one only when every NPC died", async () => {
  const fixture = createBattleTest();
  const processor = new BattleEventProcessor();

  const bossBattle = (hpp: number): GameEvent => ({
    f: { init: "1", w: { "-100": createBattleWarrior(-100, { hpp }) } },
  });

  await processor.handle(bossBattle(100));
  await processor.handle(pvpStart());
  expect(fixture.kills()).toHaveLength(0);

  await processor.handle(end);
  await processor.handle(bossBattle(100));
  await processor.handle({
    f: { w: { "-100": createBattleWarrior(-100, { hpp: 0 }) } },
  });
  await processor.handle(pvpStart(["later"]));
  expect(fixture.kills()).toHaveLength(1);
});

const matchSummary: GameEvent["match_summary"] = {
  shop_id: 1,
  small_reward_tpl: 1,
  big_reward_tpl: 1,
  huge_reward_tpl: 1,
  opponent_prof: "w",
  opponent_icon: "",
  opponent_lvl: 300,
  opponent_oplvl: 0,
  opponent_rating: 1500,
  status: 1,
  placement_cur: 1,
  placement_max: 5,
  rating: 1520,
  result: 1,
  rating_delta: 20,
  points_gained: 3,
  difficulty_rank: 2,
  daily_stage: {
    id: 1,
    points_cur: 3,
    points_max: 10,
    points_step: 1,
    rewards_last: 0,
    rewards_cur: 0,
    rewards_max: 3,
  },
};

it.each([
  matchSummary,
  {
    shop_id: "unused",
    opponent_lvl: 300,
    opponent_oplvl: 0,
    opponent_rating: 1500,
    status: 1,
    rating: 1520,
    result: 1,
    rating_delta: 20,
    difficulty_rank: 2,
  },
])(
  "tags an Abyss battle when its summary arrives late (case %$)",
  async (summary) => {
    const fixture = createBattleTest();
    const dispatcher = new EventDispatcher();
    dispatcher.handleEvent({ matchmaking_state: 5 });
    dispatcher.handleEvent(pvpStart());
    dispatcher.handleEvent(end);
    expect(useBattleStore.getState().battleState).toBe("idle");
    expect(fixture.battles()).toHaveLength(0);

    dispatcher.handleEvent(decodeGameEvent({ match_summary: summary }));

    await waitFor(() => expect(fixture.battles()).toHaveLength(1));
    const body = await fixture.battles()[0]?.json();
    expect(body.events.at(-1)).toMatchObject({
      f: { endBattle: 1 },
      match_summary: { rating_delta: 20, result: 1 },
    });
  },
);

it("still submits an Abyss battle when no summary arrives", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  onTestFinished(() => {
    vi.useRealTimers();
  });
  const fixture = createBattleTest();
  const processor = new BattleEventProcessor();
  await processor.handle({ matchmaking_state: 5 });
  await processor.handle(pvpStart());
  await processor.handle(end);
  expect(fixture.battles()).toHaveLength(0);

  await vi.advanceTimersByTimeAsync(MATCH_SUMMARY_WAIT_MS);

  await vi.waitFor(() => expect(fixture.battles()).toHaveLength(1));
});
