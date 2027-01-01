import { useEffect, useState, useSyncExternalStore } from "react";

type ClockListener = (epoch: number) => void;

type Clock = {
  epoch: number;
  listeners: Set<ClockListener>;
  interval: ReturnType<typeof setInterval> | null;
  syncVisibility: () => void;
};

const clocks = new Map<number, Clock>();

const publish = (clock: Clock) => {
  clock.epoch = Date.now();

  for (const listener of clock.listeners) listener(clock.epoch);
};

const stop = (clock: Clock) => {
  if (clock.interval === null) return;

  clearInterval(clock.interval);
  clock.interval = null;
};

const createClock = (periodMs: number): Clock => {
  const clock: Clock = {
    epoch: Date.now(),
    listeners: new Set(),
    interval: null,
    syncVisibility: () => {
      if (document.hidden) {
        stop(clock);

        return;
      }

      publish(clock);
      clock.interval ??= setInterval(() => publish(clock), periodMs);
    },
  };

  return clock;
};

const subscribe = (periodMs: number, listener: ClockListener) => {
  let clock = clocks.get(periodMs);

  if (!clock) {
    clock = createClock(periodMs);
    clocks.set(periodMs, clock);
  }

  const subscribed = clock;
  subscribed.listeners.add(listener);
  listener(Date.now());

  if (subscribed.listeners.size === 1) {
    document.addEventListener("visibilitychange", subscribed.syncVisibility);
    subscribed.syncVisibility();
  }

  return () => {
    subscribed.listeners.delete(listener);

    if (subscribed.listeners.size > 0) return;

    document.removeEventListener("visibilitychange", subscribed.syncVisibility);
    stop(subscribed);
    clocks.delete(periodMs);
  };
};

export const useNow = (periodMs: number, enabled = true): number => {
  const [now, setNow] = useState(Date.now);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- shared clock subscription that ticks the current time
  useEffect(() => {
    if (!enabled) return;

    return subscribe(periodMs, setNow);
  }, [periodMs, enabled]);

  return now;
};

type TickSubscription = (onTick: () => void) => () => void;

const tickSubscriptions = new Map<number, TickSubscription>();

const getTickSubscription = (periodMs: number): TickSubscription => {
  let tickSubscription = tickSubscriptions.get(periodMs);

  if (!tickSubscription) {
    tickSubscription = (onTick) => subscribe(periodMs, onTick);
    tickSubscriptions.set(periodMs, tickSubscription);
  }

  return tickSubscription;
};

const clockEpoch = (periodMs: number) =>
  clocks.get(periodMs)?.epoch ?? Date.now();

export const subscribeClock = (periodMs: number, listener: ClockListener) =>
  subscribe(periodMs, () => listener(clockEpoch(periodMs)));

export const useNowSelector = <Selected extends string | number | boolean>(
  periodMs: number,
  select: (epoch: number) => Selected,
): Selected =>
  useSyncExternalStore(getTickSubscription(periodMs), () =>
    select(clockEpoch(periodMs)),
  );
