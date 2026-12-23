// @vitest-environment happy-dom

import { initializeTestTranslations } from "@/lib/testing/i18n";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OpenRespawnWindowDialog } from "./open-respawn-window-dialog";
import { CloseRespawnWindowDialog } from "./close-respawn-window-dialog";

await initializeTestTranslations();

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("respawn window dialogs", () => {
  it("opens a fresh window using the time of opening after hours mounted", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-09-25T08:00:00Z"));
    const onConfirm = vi.fn().mockResolvedValue(undefined);

    const props = {
      canOpen: true,
      heroName: "Heros",
      onOpenChange: vi.fn(),
      onConfirm,
    };

    const view = render(<OpenRespawnWindowDialog {...props} open={false} />);

    vi.setSystemTime(new Date("2026-09-25T16:00:00Z"));
    view.rerender(<OpenRespawnWindowDialog {...props} open />);
    await act(async () => {
      fireEvent.click(
        screen.getByRole("button", { name: "events.respawn.openWindowButton" }),
      );
    });

    expect(onConfirm).toHaveBeenLastCalledWith({
      isFirst: false,
      updateSharedTimer: false,
      minSpawnTime: "2026-09-25T16:00:00.000Z",
      maxSpawnTime: "2026-09-25T19:00:00.000Z",
    });

    view.rerender(<OpenRespawnWindowDialog {...props} open={false} />);
    vi.setSystemTime(new Date("2026-09-26T16:00:00Z"));
    view.rerender(<OpenRespawnWindowDialog {...props} open />);
    await act(async () => {
      fireEvent.click(
        screen.getByRole("button", { name: "events.respawn.openWindowButton" }),
      );
    });
    expect(onConfirm).toHaveBeenLastCalledWith({
      isFirst: false,
      updateSharedTimer: false,
      minSpawnTime: "2026-09-26T16:00:00.000Z",
      maxSpawnTime: "2026-09-26T19:00:00.000Z",
    });
  });

  it("opens multiple first windows without touching the shared timer even after checking it", async () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    render(
      <OpenRespawnWindowDialog
        open
        heroName="Boss"
        onOpenChange={vi.fn()}
        onConfirm={onConfirm}
        canUpdateTimer
        additionalTargets={[{ id: "extra", npcName: "Second" }]}
      />,
    );
    fireEvent.click(
      screen.getByRole("checkbox", {
        name: "events.respawn.updateSharedTimer",
      }),
    );
    fireEvent.click(
      screen.getByRole("checkbox", { name: "events.respawn.isFirst" }),
    );
    fireEvent.click(screen.getByRole("checkbox", { name: "Second" }));
    await act(async () => {
      fireEvent.click(
        screen.getByRole("button", { name: "events.respawn.openWindowButton" }),
      );
    });
    expect(onConfirm).toHaveBeenCalledWith(
      expect.objectContaining({
        isFirst: true,
        additionalHeroIds: ["extra"],
        updateSharedTimer: false,
      }),
    );
  });
  it("settles a window that can still respawn as a kill at the current time", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-09-25T12:00"));
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    render(
      <CloseRespawnWindowDialog
        open
        heroName="Heros"
        window={{
          minSpawnTime: new Date("2026-09-25T11:00").toISOString(),
          maxSpawnTime: new Date("2026-09-25T14:00").toISOString(),
        }}
        onOpenChange={vi.fn()}
        onConfirm={onConfirm}
      />,
    );
    fireEvent.change(screen.getByLabelText("events.respawn.reason"), {
      target: { value: "Seen on the map" },
    });
    await act(async () => {
      fireEvent.click(
        screen.getByRole("button", {
          name: "events.respawn.closeWindowButton",
        }),
      );
    });

    const [settlement] = onConfirm.mock.calls[0] ?? [];
    expect(settlement).toMatchObject({
      killedAt: new Date("2026-09-25T12:00").toISOString(),
    });
    expect(settlement.effortOnly).not.toBe(true);
  });

  it("settles a kill from the same minute the window opened", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-09-25T11:00:50"));
    const minSpawnTime = new Date("2026-09-25T11:00:30").toISOString();
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    render(
      <CloseRespawnWindowDialog
        open
        heroName="Heros"
        window={{
          minSpawnTime,
          maxSpawnTime: new Date("2026-09-25T14:00").toISOString(),
        }}
        onOpenChange={vi.fn()}
        onConfirm={onConfirm}
      />,
    );
    fireEvent.change(screen.getByLabelText("events.respawn.reason"), {
      target: { value: "Seen on the map" },
    });
    await act(async () => {
      fireEvent.click(
        screen.getByRole("button", {
          name: "events.respawn.closeWindowButton",
        }),
      );
    });

    expect(onConfirm).toHaveBeenCalledWith(
      expect.objectContaining({ killedAt: minSpawnTime }),
    );
  });

  it("preserves failed close input for retry but does not reuse it for the next window", async () => {
    const onConfirm = vi
      .fn()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValue(undefined);

    const props = {
      canOpen: true,
      heroName: "Heros",
      onOpenChange: vi.fn(),
      onConfirm,
    };

    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-09-25T12:00"));
    const view = render(<CloseRespawnWindowDialog {...props} open />);
    fireEvent.click(
      screen.getByRole("checkbox", { name: "events.respawn.createNewWindow" }),
    );

    for (const [label, time] of [
      ["events.respawn.minSpawnTime", "15:00"],
      ["events.respawn.maxSpawnTime", "18:00"],
    ] as const) {
      const trigger = screen.getByLabelText(label);
      fireEvent.click(trigger);
      fireEvent.change(
        await screen.findByLabelText("common.dateTimePicker.time"),
        { target: { value: time } },
      );
      fireEvent.click(screen.getByText("25"));
      fireEvent.keyDown(document.activeElement ?? trigger, { key: "Escape" });
    }

    fireEvent.change(screen.getByLabelText("events.respawn.reason"), {
      target: { value: "Missed" },
    });

    const submit = () =>
      fireEvent.click(
        screen.getByRole("button", {
          name: "events.respawn.closeWindowButton",
        }),
      );

    await act(async () => {
      submit();
    });
    expect(onConfirm).toHaveBeenCalledOnce();
    expect(
      screen
        .getByRole("checkbox", { name: "events.respawn.createNewWindow" })
        .getAttribute("aria-checked"),
    ).toBe("true");
    await act(async () => {
      submit();
    });
    expect(onConfirm).toHaveBeenNthCalledWith(2, {
      createNewWindow: true,
      reason: "Missed",
      effortOnly: true,
      newMinSpawnTime: new Date("2026-09-25T15:00").toISOString(),
      newMaxSpawnTime: new Date("2026-09-25T18:00").toISOString(),
    });

    view.rerender(<CloseRespawnWindowDialog {...props} open={false} />);
    view.rerender(<CloseRespawnWindowDialog {...props} open />);
    await act(async () => {
      submit();
    });
    expect(onConfirm).toHaveBeenCalledTimes(2);
    expect(screen.getByLabelText("events.respawn.reason")).toHaveProperty(
      "value",
      "",
    );
  });
});
