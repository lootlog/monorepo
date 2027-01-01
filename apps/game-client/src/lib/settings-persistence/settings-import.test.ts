import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createSettingsDocuments,
  applySettingsDocumentValues,
} from "@/test/settings-documents-fixtures";
import {
  markSettingsImportDone,
  planSettingsImport,
  readSettingsImportState,
  SETTINGS_IMPORT_STORAGE_KEY,
} from "./settings-import";

const localTimers = {
  updatedAt: 1,
  generalConfig: {
    removeTimerAfterMs: 45_000,
    timersGrouping: true,
    timersUnderBag: false,
    countdownMode: "max",
    compactView: true,
  },
  timersSortOrder: "asc",
  timersColors: { Tanroth: "red", Heros: undefined },
  customColors: {},
  hiddenTimers: { global: ["a"], "guild-1": ["b"], "guild-9": ["c"] },
  pinnedTimers: {},
};

const localSnapshot = {
  timers: localTimers,
  hotkeys: { "toggle-chat": { type: "keyboard", key: "c" } },
  allowWorldSelection: true,
  battlePanel: { isBattleCollectionEnabled: true },
};

describe("planSettingsImport", () => {
  beforeEach(() => {
    localStorage.removeItem(SETTINGS_IMPORT_STORAGE_KEY);
  });

  it("keeps a failed marker write retryable without aborting settings saves", () => {
    markSettingsImportDone("general");
    vi.mocked(localStorage.setItem).mockImplementationOnce(() => {
      throw new DOMException("Quota exceeded", "QuotaExceededError");
    });
    markSettingsImportDone("timers");
    expect(readSettingsImportState().done).toEqual({ general: true });

    markSettingsImportDone("timers");
    expect(readSettingsImportState().done).toEqual({
      general: true,
      timers: true,
    });
  });

  it.each(["{", JSON.stringify({ version: 2, done: {} })])(
    "does not re-import another account's cached values with an unreadable marker %s",
    (marker) => {
      localStorage.setItem(SETTINGS_IMPORT_STORAGE_KEY, marker);

      const plan = planSettingsImport({
        documents: createSettingsDocuments(),
        guildDocuments: undefined,
        local: localSnapshot,
        done: readSettingsImportState().done,
        accessibleGuildIds: [],
        hasCharacterScope: true,
      });

      expect(plan.patches).toEqual([]);
      expect(localStorage.getItem(SETTINGS_IMPORT_STORAGE_KEY)).toBe(marker);
    },
  );

  it("only imports both lists together for organizations present in the successful response", () => {
    const plan = planSettingsImport({
      documents: createSettingsDocuments(),
      guildDocuments: { guilds: { "guild-1": createSettingsDocuments() } },
      local: {
        ...localSnapshot,
        timers: {
          updatedAt: 1,
          hiddenTimers: { "guild-1": ["A"], "guild-2": ["B"] },
          pinnedTimers: { "guild-1": ["C"] },
        },
      },
      done: { controls: true, general: true, gameData: true },
      accessibleGuildIds: ["guild-1", "guild-2"],
      hasCharacterScope: true,
    });

    expect(plan.patches).toEqual([
      {
        domain: "timers",
        scopeType: "GUILD",
        guildId: "guild-1",
        set: { hiddenTimers: ["A"], pinnedTimers: ["C"] },
      },
    ]);
  });

  it.each([true, false, undefined])(
    "imports appearance with legacy value %s while preserving other preferences",
    (legacyAppearance) => {
      const displayConfig =
        legacyAppearance === undefined
          ? { fontSize: 14 }
          : { fontSize: 14, legacyAppearance };

      const plan = planSettingsImport({
        documents: createSettingsDocuments(),
        guildDocuments: undefined,
        local: { ...localSnapshot, timers: { ...localTimers, displayConfig } },
        done: {},
        accessibleGuildIds: [],
        hasCharacterScope: true,
      });

      expect(
        plan.patches.find((patch) => patch.domain === "appearance")?.set,
      ).toMatchObject({
        timers: {
          displayConfig: {
            fontSize: 14,
            legacyAppearance: legacyAppearance ?? false,
          },
        },
      });
    },
  );

  it("keeps importing legacy timer maps with undefined optional properties", () => {
    const plan = planSettingsImport({
      documents: createSettingsDocuments(),
      guildDocuments: undefined,
      local: {
        ...localSnapshot,
        timers: {
          ...localTimers,
          generalConfig: { ...localTimers.generalConfig, obsolete: undefined },
          displayConfig: {
            fontSize: 14,
            showType: undefined,
            obsolete: undefined,
          },
        },
      },
      done: {},
      accessibleGuildIds: [],
      hasCharacterScope: true,
    });

    expect(
      plan.patches.find((patch) => patch.domain === "timers")?.set
        ?.generalConfig,
    ).toEqual(localTimers.generalConfig);
    expect(
      plan.patches.find((patch) => patch.domain === "appearance")?.set,
    ).toMatchObject({
      timers: { displayConfig: { fontSize: 14, legacyAppearance: false } },
    });
  });

  it("imports only browser values that differ from defaults where the server holds defaults", () => {
    const plan = planSettingsImport({
      documents: createSettingsDocuments(),
      guildDocuments: { guilds: { "guild-1": createSettingsDocuments() } },
      local: localSnapshot,
      done: {},
      accessibleGuildIds: ["guild-1"],
      hasCharacterScope: true,
    });

    expect(plan.patches).toEqual([
      {
        domain: "timers",
        scopeType: "GUILD",
        guildId: "guild-1",
        set: { hiddenTimers: ["b"] },
      },
      {
        domain: "timers",
        set: {
          generalConfig: localTimers.generalConfig,
          hiddenTimers: ["a"],
        },
      },
      {
        domain: "appearance",
        set: { timers: { timersColors: { Tanroth: "red" } } },
      },
      { domain: "controls", set: { hotkeys: localSnapshot.hotkeys } },
      { domain: "general", set: { allowWorldSelection: true } },
      {
        domain: "gameData",
        scopeType: "CHARACTER",
        set: { battlePanel: { isBattleCollectionEnabled: true } },
      },
    ]);
    expect(plan.domains).toEqual([
      "timers",
      "appearance",
      "controls",
      "general",
      "gameData",
    ]);
  });

  it("keeps a guild list already stored on the server over a stale local copy", () => {
    const guildScope = { type: "GUILD", id: "guild-1" } as const;

    const plan = planSettingsImport({
      documents: createSettingsDocuments(),
      guildDocuments: {
        guilds: {
          "guild-1": createSettingsDocuments(
            { "timers.hiddenTimers": ["server"] },
            guildScope,
          ),
        },
      },
      local: localSnapshot,
      done: { appearance: true, controls: true, general: true, gameData: true },
      accessibleGuildIds: ["guild-1"],
      hasCharacterScope: true,
    });

    expect(plan.patches).toEqual([
      {
        domain: "timers",
        set: {
          generalConfig: localTimers.generalConfig,
          hiddenTimers: ["a"],
        },
      },
      {
        domain: "appearance",
        set: { timers: { timersColors: { Tanroth: "red" } } },
      },
    ]);
  });

  it("lets stored server values win over local ones", () => {
    const documents = applySettingsDocumentValues(createSettingsDocuments(), {
      "timers.generalConfig": { removeTimerAfterMs: 10_000 },
      "controls.hotkeys": {},
      "general.allowWorldSelection": false,
    });

    const plan = planSettingsImport({
      documents,
      guildDocuments: undefined,
      local: localSnapshot,
      done: { gameData: true },
      accessibleGuildIds: [],
      hasCharacterScope: true,
    });

    expect(plan.patches).toEqual([
      { domain: "timers", set: { hiddenTimers: ["a"] } },
      {
        domain: "appearance",
        set: { timers: { timersColors: { Tanroth: "red" } } },
      },
    ]);
  });

  it("skips domains already imported and timers that were never persisted locally", () => {
    markSettingsImportDone("timers");
    markSettingsImportDone("controls");

    const plan = planSettingsImport({
      documents: createSettingsDocuments(),
      guildDocuments: undefined,
      local: { ...localSnapshot, timers: null },
      done: readSettingsImportState().done,
      accessibleGuildIds: [],
      hasCharacterScope: false,
    });

    expect(plan.patches).toEqual([
      { domain: "general", set: { allowWorldSelection: true } },
    ]);
    expect(plan.domains).toEqual(["general"]);
  });
});
