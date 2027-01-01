import {
  applySettingsPatch,
  resolveSettingsDomain,
} from "./settings-resolver.js";
import { CHAT_APPEARANCE_READABLE_PRESET } from "@lootlog/schema/chat-appearance";
import {
  migrateSettingsDocument,
  SETTINGS_CATALOG,
} from "./settings-documents.js";
import { SETTINGS_DOMAINS } from "@lootlog/schema/settings-documents";
import { describe, expect, it } from "bun:test";

describe("settings resolver", () => {
  it("keeps the whole NPC name when assigning and removing timer colors", () => {
    const patch = {
      domain: "appearance",
      scope: { type: "USER", id: "user-1" },
    } as const;

    const overrides = applySettingsPatch({
      ...patch,
      currentOverrides: { timers: { timersColors: { Dr: "blue" } } },
      set: { timers: { timersColors: { "Dr. X": "gold", "Dr. Y": "red" } } },
      unset: [],
    });

    expect(overrides).toEqual({
      timers: { timersColors: { Dr: "blue", "Dr. X": "gold", "Dr. Y": "red" } },
    });
    expect(
      applySettingsPatch({
        ...patch,
        currentOverrides: overrides,
        set: { timers: { timersColors: { Dr: "green" } } },
        unset: ["timers.timersColors.Dr. X"],
      }),
    ).toEqual({ timers: { timersColors: { Dr: "green", "Dr. Y": "red" } } });
  });

  it.each([false, true])(
    "persists legacy appearance %s while preserving other timer preferences",
    (legacyAppearance) => {
      const scope = { type: "USER", id: "user-1" } as const;

      const overrides = applySettingsPatch({
        domain: "appearance",
        scope,
        currentOverrides: {
          timers: {
            displayConfig: {
              fontSize: 14,
              legacyAppearance: !legacyAppearance,
            },
            timersColors: { "timer-1": "custom-1" },
          },
        },
        set: { timers: { displayConfig: { legacyAppearance } } },
        unset: [],
      });

      expect(
        resolveSettingsDomain("appearance", [{ scope, overrides }]).effective,
      ).toMatchObject({
        timers: {
          displayConfig: { fontSize: 14, legacyAppearance },
          timersColors: { "timer-1": "custom-1" },
        },
      });
    },
  );

  it("has valid defaults and exactly one inheritance path for every field", () => {
    for (const domain of SETTINGS_DOMAINS) {
      const definition = SETTINGS_CATALOG[domain];

      for (const fieldDefinition of Object.values(definition.fields)) {
        expect(fieldDefinition.isValid(fieldDefinition.defaultValue)).toBe(
          true,
        );
        expect(fieldDefinition.scopes[0]).toBe("USER");

        const usesCharacterPath = fieldDefinition.scopes.includes("CHARACTER");
        const usesGuildPath = fieldDefinition.scopes.includes("GUILD");
        expect(usesCharacterPath && usesGuildPath).toBe(false);
      }
    }
  });

  it("keeps every chat appearance field global to the user", () => {
    const chatFields = Object.entries(
      SETTINGS_CATALOG.appearance.fields,
    ).filter(([path]) => path.startsWith("chat."));

    expect(chatFields.length).toBeGreaterThan(0);

    for (const [, definition] of chatFields) {
      expect(definition.scopes).toEqual(["USER"]);
    }
  });

  it("removes the obsolete color mode when migrating appearance settings", () => {
    expect(
      migrateSettingsDocument(
        "appearance",
        {
          theme: "default",
          colorMode: "light",
          chat: {
            fontScalePercent: 110,
          },
        },
        2,
      ),
    ).toEqual({
      theme: "default",
      chat: {
        fontScalePercent: 110,
      },
    });
  });

  it("lifts the per-type notification server lists into one shared list", () => {
    expect(
      migrateSettingsDocument(
        "notifications",
        {
          presentation: {
            HERO: { show: true, guildIds: ["1", "2"] },
            TITAN: { show: false, guildIds: ["2", "3"] },
            message: { show: true },
          },
        },
        1,
      ),
    ).toEqual({
      presentation: {
        guildIds: ["1", "2", "3"],
        HERO: { show: true },
        TITAN: { show: false },
        message: { show: true },
      },
    });
    expect(
      SETTINGS_CATALOG.notifications.fields.presentation.isValid({
        guildIds: ["1"],
        HERO: { show: true },
      }),
    ).toBe(true);
    expect(
      SETTINGS_CATALOG.notifications.fields.presentation.isValid({
        guildIds: "1",
      }),
    ).toBe(false);
  });

  it("keeps event heroes hidden in chat for players who hid heroes", () => {
    expect(
      migrateSettingsDocument("chat", { hiddenNpcTypes: ["HERO", "TITAN"] }, 1),
    ).toEqual({ hiddenNpcTypes: ["HERO", "TITAN", "EVENT_HERO"] });
    expect(
      migrateSettingsDocument("chat", { hiddenNpcTypes: ["TITAN"] }, 1),
    ).toEqual({ hiddenNpcTypes: ["TITAN"] });
  });

  it("keeps guild announcements disabled after upgrading chat preferences", () => {
    const { effective, layers } = resolveSettingsDomain("chat", [
      {
        scope: { type: "USER", id: "user-1" },
        schemaVersion: 2,
        overrides: {
          hiddenNpcTypes: ["TITAN"],
          showOrganizationAnnouncements: false,
        },
      },
    ]);

    expect(effective).toEqual({
      hiddenNpcTypes: ["TITAN"],
      showGuildAnnouncements: false,
    });
    expect(layers[0]?.overrides).toEqual(effective);
  });

  it("accepts only known NPC ranks for hidden chat NPC types", () => {
    const { isValid } = SETTINGS_CATALOG.chat.fields.hiddenNpcTypes;

    expect(isValid(["ELITE2", "TITAN"])).toBe(true);
    expect(isValid([])).toBe(true);
    expect(isValid(["DRAGON"])).toBe(false);
    expect(isValid("TITAN")).toBe(false);
  });

  it("keeps backfilled legacy preference shapes and rejects malformed ones", () => {
    const { gameData, notifications, controls } = SETTINGS_CATALOG;

    expect(gameData.fields.detector.isValid({ HERO: { detect: false } })).toBe(
      true,
    );
    expect(gameData.fields.detector.isValid({ routingRules: [{}] })).toBe(true);
    expect(gameData.fields.detector.isValid({ routingRules: "none" })).toBe(
      false,
    );
    expect(gameData.fields.pings.isValid({ enabled: true })).toBe(true);
    expect(gameData.fields.pings.isValid({ enabled: "yes" })).toBe(false);
    expect(
      notifications.fields.presentation.isValid({ HERO: { show: true } }),
    ).toBe(true);
    expect(notifications.fields.presentation.isValid({ HERO: true })).toBe(
      false,
    );
    expect(
      notifications.fields.mutes.isValid({ players: [{ discordId: "1" }] }),
    ).toBe(true);
    expect(notifications.fields.mutes.isValid({ players: "1" })).toBe(false);
    expect(controls.fields.hotkeys.isValid({ "toggle-chat": {} })).toBe(true);
    expect(controls.fields.hotkeys.isValid({ "toggle-chat": "k" })).toBe(false);
  });

  it("keeps the text chat NPC layout chosen by the user", () => {
    const resolution = resolveSettingsDomain("appearance", [
      {
        scope: { type: "USER", id: "user-1" },
        overrides: { chat: { npcLayout: "text" } },
      },
    ]);

    expect(resolution.effective).toMatchObject({
      chat: { npcLayout: "text" },
    });
  });

  it("keeps chat values on the user layer while ignoring lower scopes", () => {
    const resolution = resolveSettingsDomain("appearance", [
      {
        scope: { type: "USER", id: "user-1" },
        overrides: {
          chat: {
            fontScalePercent: 110,
            showTimestamp: false,
          },
        },
      },
      {
        scope: { type: "GAME_ACCOUNT", id: "account-1" },
        overrides: {
          chat: {
            fontScalePercent: 90,
          },
        },
      },
      {
        scope: { type: "CHARACTER", id: "character-1" },
        overrides: {
          chat: {
            messageGapPx: 8,
          },
        },
      },
    ]);

    expect(resolution.effective).toMatchObject({
      chat: {
        fontScalePercent: 110,
        messageGapPx: CHAT_APPEARANCE_READABLE_PRESET.messageGapPx,
        showTimestamp: false,
      },
    });
    expect(resolution.sources).toMatchObject({
      "chat.fontScalePercent": {
        type: "USER",
        id: "user-1",
      },
      "chat.messageGapPx": "DEFAULT",
      "chat.showTimestamp": {
        type: "USER",
        id: "user-1",
      },
      "chat.npcLayout": "DEFAULT",
    });
  });

  it("creates and removes field overrides without changing sibling values", () => {
    const withOverride = applySettingsPatch({
      domain: "appearance",
      scope: { type: "USER", id: "user-1" },
      currentOverrides: {
        chat: {
          showTimestamp: false,
        },
      },
      set: {
        chat: {
          fontScalePercent: 125,
        },
      },
      unset: [],
    });

    expect(withOverride).toEqual({
      chat: {
        showTimestamp: false,
        fontScalePercent: 125,
      },
    });

    expect(
      applySettingsPatch({
        domain: "appearance",
        scope: { type: "USER", id: "user-1" },
        currentOverrides: withOverride,
        set: {},
        unset: ["chat.fontScalePercent"],
      }),
    ).toEqual({
      chat: {
        showTimestamp: false,
      },
    });
  });

  it("replaces arrays and ignores malformed stored values", () => {
    const patched = applySettingsPatch({
      domain: "timers",
      scope: { type: "GUILD", id: "guild-1" },
      currentOverrides: {
        hiddenTimers: ["timer-1"],
      },
      set: {
        hiddenTimers: ["timer-2"],
      },
      unset: [],
    });

    expect(patched.hiddenTimers).toEqual(["timer-2"]);
    expect(
      resolveSettingsDomain("appearance", [
        {
          scope: { type: "USER", id: "user-1" },
          overrides: { chat: { fontScalePercent: "broken" } },
        },
      ]).effective,
    ).toMatchObject({
      chat: {
        fontScalePercent: 100,
      },
    });
  });

  it("recursively merges object settings registered at their root path", () => {
    expect(
      applySettingsPatch({
        domain: "timers",
        scope: { type: "USER", id: "user-1" },
        currentOverrides: {
          generalConfig: {
            countdownMode: "max",
            timersGrouping: false,
          },
        },
        set: {
          generalConfig: {
            timersGrouping: true,
          },
        },
        unset: [],
      }),
    ).toEqual({
      generalConfig: {
        countdownMode: "max",
        timersGrouping: true,
      },
    });
  });

  it("rejects ambiguous and out-of-scope patches", () => {
    expect(() =>
      applySettingsPatch({
        domain: "appearance",
        scope: { type: "GUILD", id: "guild-1" },
        currentOverrides: {},
        set: {
          chat: {
            fontScalePercent: 120,
          },
        },
        unset: [],
      }),
    ).toThrow(/scope/i);

    expect(() =>
      applySettingsPatch({
        domain: "appearance",
        scope: { type: "GAME_ACCOUNT", id: "account-1" },
        currentOverrides: {},
        set: {
          chat: {
            fontScalePercent: 120,
          },
        },
        unset: [],
      }),
    ).toThrow(/scope/i);

    for (const type of ["GUILD", "GAME_ACCOUNT"] as const) {
      const currentOverrides = { chat: { fontScalePercent: 120 } };

      expect(() =>
        applySettingsPatch({
          domain: "appearance",
          scope: { type, id: "scope-1" },
          currentOverrides,
          set: {},
          unset: ["chat.fontScalePercent"],
        }),
      ).toThrow(/scope/i);

      expect(currentOverrides).toEqual({ chat: { fontScalePercent: 120 } });
    }

    expect(() =>
      applySettingsPatch({
        domain: "appearance",
        scope: { type: "USER", id: "user-1" },
        currentOverrides: {},
        set: {
          chat: {
            fontScalePercent: 120,
          },
        },
        unset: ["chat.fontScalePercent"],
      }),
    ).toThrow(/set.*unset/i);
  });
});
