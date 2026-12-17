import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Other } from "@lootlog/margonem/others";
import {
  getOtherCatchingGuildsTarget,
  useCharacterTooltipCatchingGuildsStore,
} from "@/store/character-tooltip-catching-guilds.store";
import { useOnlineCharacterOwnersStore } from "@/store/online-character-owners.store";
import { useSettingsStore } from "@/store/settings.store";
import { useGameStore } from "@/store/game.store";
import { appendCatchingGuildsTooltipSection } from "./catching-guilds";

const fixedNow = new Date("2026-12-01T12:00:00.000Z");

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(fixedNow);
});

afterEach(() => {
  vi.useRealTimers();
});

const createOther = (): Other => ({
  d: {
    account: 9822301,
    icon: "other.gif",
    id: "617",
    lvl: 300,
    nick: "Other",
    prof: "w",
  },
});

function setOnlineOwner(guildMemberName?: string): void {
  useOnlineCharacterOwnersStore.getState().setPresenceResponse(
    {
      "player-discord": [
        {
          discordId: "player-discord",
          isAfk: false,
          player: {
            accountId: "9822301",
            characterId: "617",
            icon: "other.gif",
            lvl: 300,
            name: "Other",
            prof: "w",
            world: "tempest",
          },
        },
      ],
    },
    guildMemberName
      ? {
          "player-discord": {
            avatar: null,
            color: null,
            id: 1,
            name: guildMemberName,
            userId: "player-discord",
          },
        }
      : undefined,
  );
}

function getTarget() {
  const target = getOtherCatchingGuildsTarget(createOther());

  if (!target) {
    throw new Error("Expected an online character owner");
  }

  return target;
}

describe("appendCatchingGuildsTooltipSection", () => {
  beforeEach(() => {
    useCharacterTooltipCatchingGuildsStore.getState().clear();
    useOnlineCharacterOwnersStore.getState().clearOwners();
    useSettingsStore.setState({
      guildIdByCharId: { "hero-1": "guild-1" },
    });
    useGameStore.getState().replaceGame({
      hero: {
        accountId: "1",
        characterId: "hero-1",
        currentHp: 1,
        icon: "hero.gif",
        level: 300,
        maxHp: 1,
        name: "Hero",
        profession: "w",
        stasis: false,
        x: 1,
        y: 2,
      },
      gameVersion: "pl",
      interface: "ni",
      map: { id: 1, name: "Map", visibility: 30 },
      world: "tempest",
    });
    Object.defineProperty(window, "Engine", {
      configurable: true,
      value: { hero: { d: { id: "hero-1" } } },
    });
  });

  it("does not extend other tooltips while shift is not pressed", () => {
    expect(
      appendCatchingGuildsTooltipSection({
        baseHtml: "<div>Other</div>",
        character: createOther(),
        interface: "ni",
        currentHtml: "<div>Other</div>",
      }),
    ).toBe("<div>Other</div>");
  });

  it("does not extend tooltips when all Discords are selected", () => {
    useSettingsStore.setState({
      guildIdByCharId: { "hero-1": "all" },
    });
    useCharacterTooltipCatchingGuildsStore.getState().setShiftPressed(true);

    expect(
      appendCatchingGuildsTooltipSection({
        baseHtml: "<div>Other</div>",
        character: createOther(),
        interface: "ni",
        currentHtml: "<div>Other</div>",
      }),
    ).toBe("<div>Other</div>");
  });

  it("shows loading state before a cache entry exists", () => {
    useCharacterTooltipCatchingGuildsStore.getState().setShiftPressed(true);
    setOnlineOwner();

    expect(
      appendCatchingGuildsTooltipSection({
        baseHtml: "<div>Other</div>",
        character: createOther(),
        interface: "ni",
        currentHtml: "<div>Other</div>",
      }),
    ).toContain("Ładowanie…");
  });

  it("shows loading state when the cache entry is loading", () => {
    const store = useCharacterTooltipCatchingGuildsStore.getState();
    store.setShiftPressed(true);
    setOnlineOwner();
    store.setLoading(getTarget());

    expect(
      appendCatchingGuildsTooltipSection({
        baseHtml: "<div>Other</div>",
        character: createOther(),
        interface: "ni",
        currentHtml: "<div>Other</div>",
      }),
    ).toContain("Ładowanie…");
  });

  it("shows escaped guild names for successful entries", () => {
    const store = useCharacterTooltipCatchingGuildsStore.getState();
    store.setShiftPressed(true);
    setOnlineOwner("Member <One>");
    store.setSuccess(
      getTarget(),
      [
        { id: "guild-1", name: "Alpha <One>" },
        { id: "guild-2", name: "Beta & Co" },
      ],
      fixedNow.getTime(),
    );

    const result = appendCatchingGuildsTooltipSection({
      baseHtml: "<div>Other</div>",
      character: createOther(),
      interface: "ni",
      currentHtml: "<div>Other</div>",
    });

    expect(result).toContain("Gra dla:");
    expect(result).toContain("Member &lt;One&gt;");
    expect(result).toContain("Alpha &lt;One&gt;");
    expect(result).toContain("Beta &amp; Co");
  });

  it("shows an empty state for successful entries without guilds", () => {
    const store = useCharacterTooltipCatchingGuildsStore.getState();
    store.setShiftPressed(true);
    setOnlineOwner();
    store.setSuccess(getTarget(), [], fixedNow.getTime());

    expect(
      appendCatchingGuildsTooltipSection({
        baseHtml: "<div>Other</div>",
        character: createOther(),
        interface: "ni",
        currentHtml: "<div>Other</div>",
      }),
    ).toContain("Brak wspólnych Lootlogów");
  });

  it("tells the player the character does not play with their Lootlog", () => {
    useCharacterTooltipCatchingGuildsStore.getState().setShiftPressed(true);

    expect(
      appendCatchingGuildsTooltipSection({
        baseHtml: "<div>Other</div>",
        character: createOther(),
        interface: "ni",
        currentHtml: "<div>Other</div>",
      }),
    ).toContain("Nie gra z Twoim Lootlogiem");
  });

  it("shows an error state", () => {
    const store = useCharacterTooltipCatchingGuildsStore.getState();
    store.setShiftPressed(true);
    setOnlineOwner();
    store.setError(getTarget());

    expect(
      appendCatchingGuildsTooltipSection({
        baseHtml: "<div>Other</div>",
        character: createOther(),
        interface: "ni",
        currentHtml: "<div>Other</div>",
      }),
    ).toContain("Nie udało się pobrać danych z Lootloga");
  });

  it("shows an error state when the presence snapshot fails", () => {
    useCharacterTooltipCatchingGuildsStore.getState().setShiftPressed(true);
    useOnlineCharacterOwnersStore.getState().setError();

    expect(
      appendCatchingGuildsTooltipSection({
        baseHtml: "<div>Other</div>",
        character: createOther(),
        interface: "ni",
        currentHtml: "<div>Other</div>",
      }),
    ).toContain("Nie udało się pobrać danych z Lootloga");
  });

  it("explains missing access to online players", () => {
    useCharacterTooltipCatchingGuildsStore.getState().setShiftPressed(true);
    useOnlineCharacterOwnersStore.getState().setForbidden();

    expect(
      appendCatchingGuildsTooltipSection({
        baseHtml: "<div>Other</div>",
        character: createOther(),
        interface: "ni",
        currentHtml: "<div>Other</div>",
      }),
    ).toContain("Nie masz dostępu do graczy online");
  });

  it("keeps the last presence answer while owners refresh", () => {
    useCharacterTooltipCatchingGuildsStore.getState().setShiftPressed(true);
    useOnlineCharacterOwnersStore.getState().setPresenceResponse({});
    useOnlineCharacterOwnersStore.getState().setLoading();

    expect(
      appendCatchingGuildsTooltipSection({
        baseHtml: "<div>Other</div>",
        character: createOther(),
        interface: "ni",
        currentHtml: "<div>Other</div>",
      }),
    ).toContain("Nie gra z Twoim Lootlogiem");
  });
});
