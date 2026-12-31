import { render as renderUi, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import {
  seedSettingsDocumentValues,
  soundSettingValues,
} from "@/test/settings-documents-fixtures";
import { createGuildPreferencesTest } from "@/test/guild-preferences-test";
import { createSoundSettings } from "@/test/sound-settings-fixtures";
import { setTestRuntimeGame } from "@/test/test-runtime-window";
import { settingsPatchQueue } from "@/lib/settings-persistence/settings-patch-client";
import { useSettingsStore } from "@/store/settings.store";
import { SoundsSettingsTab } from "./sounds-settings-tab";

let harness: ReturnType<typeof createGuildPreferencesTest>;

const render = () =>
  renderUi(<SoundsSettingsTab />, { wrapper: harness.wrapper });

const lastPatchOperations = () => {
  const body = harness.request.mock.lastCall?.[1]?.body;

  return body ? JSON.parse(String(body)).operations : undefined;
};

describe("SoundsSettingsTab", () => {
  beforeEach(() => {
    harness = createGuildPreferencesTest();
    harness.setPreferences({ userId: "user-1" });
    seedSettingsDocumentValues(
      harness.queryClient,
      soundSettingValues(
        createSoundSettings({
          notificationsVolume: 0.6,
          detectorVolume: 0.5,
          timersVolume: 0.4,
        }),
      ),
    );
    harness.request.mockImplementation(harness.respondWithSettings);
    useSettingsStore.setState({ soundsMuted: false, masterVolume: 0.8 });
    setTestRuntimeGame({ interface: "ni" });
  });

  it("hides ping sound settings on the old interface", () => {
    setTestRuntimeGame({ interface: "si" });
    render();

    expect(
      screen.queryByRole("slider", { name: "Pingi" }),
    ).not.toBeInTheDocument();
  });

  it("shows ping sound settings on the new interface", () => {
    render();

    expect(screen.getByRole("slider", { name: "Pingi" })).toBeInTheDocument();
  });

  it("mutes every add-on sound from the master volume row", async () => {
    const user = userEvent.setup();
    render();

    await user.click(screen.getAllByRole("button", { name: "Wycisz" })[0]!);

    expect(useSettingsStore.getState().soundsMuted).toBe(true);
    expect(
      screen.getAllByRole("button", { name: "Włącz dźwięk" })[0],
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("persists a category mute as a zero volume", async () => {
    const user = userEvent.setup();
    render();

    const notificationsSlider = screen.getByRole("slider", {
      name: "Powiadomienia",
    });

    let control: HTMLElement | null = notificationsSlider;
    let muteButton: HTMLButtonElement | null = null;

    while (control && !muteButton) {
      muteButton = control.querySelector('button[aria-label="Wycisz"]');
      control = control.parentElement;
    }

    if (!muteButton) throw new Error("Missing notifications mute button");
    await user.click(muteButton);

    await waitFor(() => {
      expect(lastPatchOperations()).toEqual([
        expect.objectContaining({
          domain: "sounds",
          set: { notificationsVolume: 0 },
        }),
      ]);
    });
  });

  it("flags an invalid sound url instead of saving it", async () => {
    vi.useFakeTimers({
      shouldAdvanceTime: true,
      toFake: ["setTimeout", "clearTimeout"],
    });
    onTestFinished(() => {
      vi.useRealTimers();
    });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render();

    const input = screen.getByRole("textbox", { name: "Komunikaty" });
    await user.type(input, "not a url");

    expect(screen.getByText("Nieprawidłowy adres URL")).toBeInTheDocument();
    expect(input).toHaveAttribute("aria-invalid", "true");
    await vi.runOnlyPendingTimersAsync();
    expect(harness.request).not.toHaveBeenCalled();
  });

  it("saves a detector URL without replacing the volume with the local default", async () => {
    const user = userEvent.setup();
    render();

    const input = screen.getAllByRole("textbox", { name: "Heros" })[1]!;
    await user.type(input, "https://audio.test/hero.mp3");

    await settingsPatchQueue.flush();
    expect(lastPatchOperations()).toEqual([
      expect.objectContaining({
        domain: "sounds",
        set: {
          detectorConfig: { HERO: { soundUrl: "https://audio.test/hero.mp3" } },
        },
      }),
    ]);
  });

  it("changes the timer sound switch and URL independently for one NPC type", async () => {
    const user = userEvent.setup();
    render();

    await user.click(
      screen.getByRole("switch", { name: "Dźwięk dla typu Heros" }),
    );

    await settingsPatchQueue.flush();
    expect(lastPatchOperations()).toEqual([
      expect.objectContaining({
        domain: "sounds",
        set: { timersConfig: { HERO: { enabled: true } } },
      }),
    ]);

    const soundUrl = "https://audio.test/hero.mp3";
    const input = screen.getAllByRole("textbox", { name: "Heros" })[2]!;
    await user.type(input, soundUrl);
    await settingsPatchQueue.flush();
    expect(lastPatchOperations()).toEqual([
      expect.objectContaining({
        domain: "sounds",
        set: { timersConfig: { HERO: { soundUrl } } },
      }),
    ]);
  });
});
