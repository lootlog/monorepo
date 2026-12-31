import {
  act,
  render as renderUi,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useWindowsStore } from "@/store/windows.store";
import { useSettingsUiStore } from "@/features/settings/settings-ui.store";
import { SETTINGS_MANIFEST } from "@/features/settings/settings-manifest";
import { setTestRuntimeGame } from "@/test/test-runtime-window";
import type { OwnCharacterAuraResponseDto } from "@lootlog/client/main";
import { queryKeys } from "@/lib/query-keys";
import { createGuildPreferencesTest } from "@/test/guild-preferences-test";
import { createSoundSettings } from "@/test/sound-settings-fixtures";
import {
  seedSettingsDocumentValues,
  soundSettingValues,
} from "@/test/settings-documents-fixtures";

import { Settings } from "@/features/settings/settings";
import { SettingsTabs } from "./settings-tabs";

let harness: ReturnType<typeof createGuildPreferencesTest>;

const render = () => renderUi(<SettingsTabs />, { wrapper: harness.wrapper });

beforeEach(() => {
  harness = createGuildPreferencesTest();
  seedSettingsDocumentValues(
    harness.queryClient,
    soundSettingValues(createSoundSettings()),
  );
  vi.spyOn(HTMLElement.prototype, "scrollIntoView").mockImplementation(
    () => {},
  );
  useSettingsUiStore.getState().reset();
  useWindowsStore.setState((state) => ({
    ...state,
    settings: {
      ...state.settings,
      open: true,
      size: { width: 760, height: 520 },
      state: { activeTab: "general" },
    },
  }));
});

afterEach(() => {
  vi.restoreAllMocks();
});

const lastScrollTarget = () =>
  vi.mocked(HTMLElement.prototype.scrollIntoView).mock.contexts.at(-1);

describe("SettingsTabs", () => {
  it("opens the selected domain", async () => {
    const user = userEvent.setup();
    render();

    const soundsTab = screen.getByRole("tab", { name: "Dźwięki" });

    await user.click(soundsTab);

    expect(soundsTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("Głośność główna")).toBeInTheDocument();
  });

  it("loads and saves a new shared aura without unlocking general or private auras", async () => {
    const user = userEvent.setup();
    setTestRuntimeGame({ hero: { accountId: "7", characterId: "42" } });

    const own: OwnCharacterAuraResponseDto = {
      auras: [],
      canChange: false,
      canGrant: false,
      personalAuraIds: [
        "kyubi",
        "bladecourt",
        "leviathan",
        "cranes",
        "stormwolf",
      ],
    };

    const key = queryKeys.ownAura();
    harness.queryClient.setQueryData(key, {
      ...own,
      personalAuraIds: ["kyubi"],
    });
    harness.request.mockImplementation(async (input, init) => {
      const request = new Request(input, init);

      if (new URL(request.url).searchParams.get("auraCatalog") !== "3")
        return Response.json({ ...own, personalAuraIds: [] });

      return Response.json(
        request.method === "PUT"
          ? { ...own, auras: [await request.json()] }
          : own,
      );
    });
    render();
    await user.click(screen.getByRole("tab", { name: "Wygląd" }));
    await user.click(screen.getByRole("tab", { name: "Aura postaci" }));

    const cranes = await screen.findByRole("radio", {
      name: "Papierowe żurawie",
    });

    expect(screen.getByRole("radio", { name: "Brak" })).toBeChecked();
    expect(screen.queryByRole("radio", { name: "Boski blask" })).toBeNull();
    expect(screen.queryByRole("radio", { name: "Podniebie" })).toBeNull();
    expect(screen.getByRole("radio", { name: "Kyubi" })).toBeEnabled();
    await user.click(cranes);
    await waitFor(() =>
      expect(
        harness.queryClient.getQueryData<OwnCharacterAuraResponseDto>(key)
          ?.auras,
      ).toEqual([
        {
          gameVersion: "pl",
          gameAccountId: "7",
          characterId: "42",
          auraId: "cranes",
        },
      ]),
    );
  });

  it("opens detector routing through its Discord alias", async () => {
    const user = userEvent.setup();
    render();

    await user.type(
      screen.getByRole("textbox", { name: "Szukaj w ustawieniach" }),
      "discord",
    );
    await user.click(
      screen.getByRole("option", { name: "Gdzie wysyłać powiadomienia" }),
    );

    expect(screen.getByRole("tab", { name: "Wykrywacz" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("scrolls to the text scale slider selected from search", async () => {
    const user = userEvent.setup();
    render();

    await user.type(
      screen.getByRole("textbox", { name: "Szukaj w ustawieniach" }),
      "skala tekstu",
    );
    await user.click(screen.getByRole("option", { name: "Skala tekstu" }));

    await waitFor(() =>
      expect(lastScrollTarget()).toContainElement(
        screen.getByRole("slider", { name: "Skala tekstu" }),
      ),
    );
  });

  it("shows subsection navigation only when the domain has multiple subsections", async () => {
    const user = userEvent.setup();
    render();

    await user.click(screen.getByRole("tab", { name: "Sterowanie" }));

    expect(
      screen.queryByRole("tablist", { name: "Sekcje ustawień" }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Czat" }));

    const subsections = within(
      screen.getByRole("tablist", { name: "Sekcje ustawień" }),
    );

    expect(
      subsections.getByRole("tab", { name: "Wygląd" }),
    ).toBeInTheDocument();
    expect(
      subsections.getByRole("tab", { name: "Filtry" }),
    ).toBeInTheDocument();
  });

  it("uses an icon rail and opens the overlaid search panel when compact", async () => {
    const user = userEvent.setup();
    useWindowsStore.setState((state) => ({
      ...state,
      settings: {
        ...state.settings,
        size: { ...state.settings.size, width: 500 },
      },
    }));

    render();

    expect(
      screen.queryByRole("textbox", { name: "Szukaj w ustawieniach" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Dźwięki" })).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Szukaj w ustawieniach" }),
    );
    expect(
      screen.getByRole("textbox", { name: "Szukaj w ustawieniach" }),
    ).toBeInTheDocument();
  });
});

describe("SettingsTabs keyboard and start view", () => {
  it("focuses search with Ctrl+F only while focus is inside the window and closes on Escape", async () => {
    const user = userEvent.setup();
    renderUi(<Settings />, { wrapper: harness.wrapper });

    const outside = document.createElement("button");
    document.body.append(outside);
    outside.focus();
    await user.keyboard("{Control>}f{/Control}");
    expect(
      screen.getByRole("textbox", { name: "Szukaj w ustawieniach" }),
    ).not.toHaveFocus();

    screen.getByRole("tab", { name: "Ogólne" }).focus();
    await user.keyboard("{Control>}f{/Control}");

    const search = screen.getByRole("textbox", {
      name: "Szukaj w ustawieniach",
    });

    expect(search).toHaveFocus();

    await user.type(search, "skala");
    await user.keyboard("{Escape}");
    expect(search).toHaveValue("");
    expect(useWindowsStore.getState().settings.open).toBe(true);

    await user.keyboard("{Escape}");
    expect(useWindowsStore.getState().settings.open).toBe(false);
    outside.remove();
  });

  it("opens the selected search result with the keyboard and marks it active for assistive tech", async () => {
    const user = userEvent.setup();
    render();

    const search = screen.getByRole("textbox", {
      name: "Szukaj w ustawieniach",
    });

    await user.type(search, "chat");
    await user.keyboard("{ArrowDown}");

    const options = screen.getAllByRole("option");

    expect(options[1]).toHaveAttribute("aria-selected", "true");
    expect(search).toHaveAttribute("aria-activedescendant", options[1]?.id);

    await user.keyboard("{Enter}");

    await waitFor(() =>
      expect(
        document.querySelector('[data-settings-highlighted="true"]'),
      ).toHaveAttribute(
        "data-settings-control",
        options[1]?.id.replace("settings-search-option-", ""),
      ),
    );
    expect(search).toHaveValue("");
  });
});

describe("SettingsTabs manifest coverage", () => {
  beforeEach(() => {
    setTestRuntimeGame({ interface: "ni" });

    const ownAura: OwnCharacterAuraResponseDto = {
      auras: [],
      canChange: true,
      canGrant: false,
      personalAuraIds: [],
    };

    harness.queryClient.setQueryData(queryKeys.ownAura(), ownAura);
  });

  const uncoveredSubsections = new Set(["catching", "debug"]);

  for (const domain of SETTINGS_MANIFEST) {
    for (const subsection of domain.subsections) {
      if (uncoveredSubsections.has(subsection.id)) continue;

      it(`scrolls to search results in ${domain.id}/${subsection.id}`, () => {
        useWindowsStore.getState().setSettingsPath(domain.id, subsection.id);
        render();

        for (const control of subsection.controls) {
          act(() => useSettingsUiStore.getState().openControl(control.id));

          expect(lastScrollTarget()).toHaveAttribute(
            "data-settings-control",
            control.id,
          );
        }
      });
    }
  }
});
