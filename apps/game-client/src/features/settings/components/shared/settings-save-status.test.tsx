import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { settingsPatchQueue } from "@/lib/settings-persistence/settings-patch-client";
import { useSettingsSaveStatusStore } from "@/lib/settings-persistence/settings-save-status.store";
import { createGuildPreferencesTest } from "@/test/guild-preferences-test";
import { setTestRuntimeGame } from "@/test/test-runtime-window";
import { useBattlePanelStore } from "@/store/battle-panel.store";
import { useSettingsStore } from "@/store/settings.store";
import { storageKey } from "@/lib/storage-key";
import { SettingsSaveStatus } from "./settings-save-status";

describe("SettingsSaveStatus", () => {
  afterEach(() => {
    useSettingsStore.setState(useSettingsStore.getInitialState(), true);
    useBattlePanelStore.setState(useBattlePanelStore.getInitialState(), true);
    useSettingsSaveStatusStore.getState().setStatus("idle");
    vi.restoreAllMocks();
  });

  it("offers a retry after a failed save that resends the retained patch", async () => {
    const retry = vi
      .spyOn(settingsPatchQueue, "retry")
      .mockResolvedValue(undefined);

    const user = userEvent.setup();
    render(<SettingsSaveStatus />);
    expect(screen.getByRole("status")).toBeEmptyDOMElement();

    useSettingsSaveStatusStore.getState().setStatus("saving");
    expect(await screen.findByText("Zapisywanie…")).toBeInTheDocument();

    useSettingsSaveStatusStore
      .getState()
      .setStatus("error", () => void settingsPatchQueue.retry());

    await user.click(await screen.findByRole("button", { name: "Ponów" }));

    expect(retry).toHaveBeenCalledTimes(1);
  });

  it("retries the latest unsaved local change without masking a server failure", async () => {
    const user = userEvent.setup();

    setTestRuntimeGame();
    const { request, respondWithSettings } = createGuildPreferencesTest();
    request
      .mockResolvedValueOnce(Response.json({}, { status: 503 }))
      .mockImplementation(respondWithSettings);

    const failWrite = () => {
      throw new DOMException("Full", "QuotaExceededError");
    };

    vi.mocked(localStorage.setItem).withImplementation(failWrite, () => {
      useSettingsStore.getState().setMasterVolume(0.2);
      useSettingsStore.getState().setMasterVolume(0.7);
      useSettingsStore.getState().toggleAllowWorldSelection();
      useBattlePanelStore.getState().toggleBattleCollection();
    });
    await settingsPatchQueue.flush();
    render(<SettingsSaveStatus />);
    expect(screen.getByText("Błąd zapisu")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Ponów" }));
    expect(
      await screen.findByText("Nie zapisano w przeglądarce"),
    ).toBeVisible();
    const body = JSON.parse(String(request.mock.calls.at(-1)?.[1]?.body));
    expect(body.operations).toMatchObject([
      {
        scope: { type: "USER", id: "user" },
        set: { allowWorldSelection: true },
      },
      {
        scope: { type: "CHARACTER", id: "202:101" },
        set: { battlePanel: { isBattleCollectionEnabled: true } },
      },
    ]);
    await user.click(screen.getByRole("button", { name: "Ponów" }));

    expect(screen.queryByText("Nie zapisano w przeglądarce")).toBeNull();

    const stored = JSON.parse(
      localStorage.getItem(storageKey("ll:settings:state")) ?? "null",
    );

    expect(stored.state.masterVolume).toBe(0.7);
    expect(stored.state.allowWorldSelection).toBe(true);

    const battle = JSON.parse(
      localStorage.getItem(storageKey("ll:battle-panel:state")) ?? "null",
    );

    expect(battle.state.isBattleCollectionEnabled).toBe(true);
  });

  it("shows the saved confirmation only for a moment", async () => {
    render(<SettingsSaveStatus />);

    useSettingsSaveStatusStore.getState().setStatus("saved");
    expect(await screen.findByText("Zapisano")).toBeInTheDocument();

    await waitFor(
      () => expect(screen.queryByText("Zapisano")).not.toBeInTheDocument(),
      { timeout: 2500 },
    );
  });
});
