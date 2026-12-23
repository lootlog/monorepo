// @vitest-environment happy-dom

import { initializeTestTranslations } from "@/lib/testing/i18n";
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { EventTimer } from "@/lib/api/event-types";
import { useAssignmentCountdown } from "../../hooks/utils/use-assignment-countdown";
import { HeroTimerCountdown } from "./hero-timer-countdown";
import { HeroTimerDisplay } from "./hero-timer-display";

const translations = {
  "events.heroes.untilMin": "min za {{time}}",
  "events.heroes.untilMax": "max za {{time}}",
  "events.heroes.timerExpired": "Timer wygasł",
  "events.heroes.countdownUntilSpawnWindow": "Odliczanie do min respu",
  "events.heroes.countdownUntilSpawnWindowEnd": "Odliczanie do max respu",
  "events.respawn.maxSpawnTime": "Max resp",
  "events.respawn.minSpawnTime": "Min resp",
};

const i18n = await initializeTestTranslations(translations);

const timer: EventTimer = {
  npcId: 123,
  world: "tempest",
  minSpawnTime: "2026-07-30T12:00:00.000Z",
  maxSpawnTime: "2026-07-30T15:00:00.000Z",
  npc: {
    name: "Test Hero",
    icon: null,
  },
};

describe("HeroTimerCountdown", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("shows a countdown to the beginning of the spawn window when tapped", () => {
    vi.setSystemTime("2026-07-30T11:00:00.000Z");

    render(<HeroTimerCountdown timer={timer} />);

    act(() =>
      fireEvent.click(screen.getByRole("button", { name: /01:00:00/ })),
    );

    expect(screen.getByText("Odliczanie do min respu")).toBeTruthy();
    expect(screen.queryByText("Odliczanie do max respu")).toBeNull();
  });

  it("counts to the same moment in the list and on the monster page before min", () => {
    vi.setSystemTime("2026-07-30T11:00:00.000Z");
    render(<HeroTimerCountdown timer={timer} />);
    render(<HeroTimerDisplay timer={timer} t={i18n.t} />);

    expect(screen.getAllByText("min za 01:00:00")).toHaveLength(2);
  });

  it("shows a countdown to the end of an open spawn window", () => {
    vi.setSystemTime("2026-07-30T13:00:00.000Z");

    render(<HeroTimerCountdown timer={timer} />);

    act(() =>
      fireEvent.click(screen.getByRole("button", { name: /02:00:00/ })),
    );

    expect(screen.getByText("Odliczanie do max respu")).toBeTruthy();
  });

  it("keeps other countdowns advancing after one timer expires and unmounts", () => {
    vi.setSystemTime("2026-07-30T14:59:59.000Z");

    const first = render(<HeroTimerCountdown timer={timer} />);
    render(
      <HeroTimerCountdown
        timer={{ ...timer, maxSpawnTime: "2026-07-30T15:00:03.000Z" }}
      />,
    );

    act(() => vi.advanceTimersByTime(1000));
    expect(screen.getByText("Timer wygasł")).toBeTruthy();
    expect(screen.getByText("max za 00:00:03")).toBeTruthy();

    first.unmount();
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.getByText("max za 00:00:02")).toBeTruthy();

    act(() => vi.advanceTimersByTime(2000));
    expect(screen.getByText("Timer wygasł")).toBeTruthy();
  });

  it("unlocks assignments on the shared clock after the hero timer expires", () => {
    vi.setSystemTime("2026-07-30T14:59:59.000Z");
    render(<HeroTimerCountdown timer={timer} />);
    const enabledAt = Date.now() + 2000;

    const { result } = renderHook(() =>
      useAssignmentCountdown(true, enabledAt),
    );

    expect(result.current.isEnabled).toBe(false);
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.getByText("Timer wygasł")).toBeTruthy();
    expect(result.current.isEnabled).toBe(false);

    act(() => vi.advanceTimersByTime(1000));
    expect(result.current).toEqual({ isEnabled: true, formattedTime: null });
  });
});
