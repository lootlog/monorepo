import { QueryClient, QueryObserver } from "@tanstack/react-query";
import {
  getListEventMapsQueryKey,
  getListEventHeroTimersQueryKey,
} from "@lootlog/client/main";
import { expect, it, onTestFinished } from "vitest";
import { refreshEvent } from "./use-event-updates";

it("does not let pre-settlement reads hide the new window and map assignments", async () => {
  const client = new QueryClient();

  const pin = {
    guildId: "org",
    eventId: "event",
    heroId: "hero",
    world: "world",
  };

  const stale = Promise.withResolvers<string>();

  const keys = [
    getListEventMapsQueryKey(pin),
    getListEventHeroTimersQueryKey(pin),
  ];

  for (const queryKey of keys) {
    let pending = true;

    const observer = new QueryObserver(client, {
      queryKey,
      queryFn: () => {
        if (!pending) return "after";
        pending = false;

        return stale.promise;
      },
    });

    onTestFinished(observer.subscribe(() => {}));
  }

  const updated = refreshEvent(client, pin);
  stale.resolve("before");
  await updated;
  expect(keys.map((key) => client.getQueryData(key))).toEqual([
    "after",
    "after",
  ]);
});
