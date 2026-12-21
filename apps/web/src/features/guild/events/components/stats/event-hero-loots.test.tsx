// @vitest-environment happy-dom

import { initializeTestTranslations } from "@/lib/testing/i18n";
import { Capability } from "@lootlog/schema/permissions";
import {
  cleanup,
  render,
  screen,
  fireEvent,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, onTestFinished } from "vitest";
import { createLoot } from "@/lib/testing/loot";
import { createLootTestWrapper } from "@/lib/testing/loot-wrapper";
import { configureApiClients } from "@lootlog/client/transport";
import { EventHeroLoots } from "./event-hero-loots";

await initializeTestTranslations();

afterEach(() => {
  cleanup();
});

describe("EventHeroLoots", () => {
  it("keeps older loot pages scoped to the same event, target and kill", async () => {
    const requests: URL[] = [];
    onTestFinished(
      configureApiClients({
        main: {
          baseUrl: "https://api.test",
          fetch: async (input) => {
            const url = new URL(
              input instanceof Request ? input.url : input.toString(),
            );

            if (url.pathname.endsWith("/limits")) return Response.json({});
            requests.push(url);

            return Response.json({
              items: requests.length === 1 ? [createLoot(2)] : [createLoot(1)],
              nextCursor: requests.length === 1 ? "older" : null,
            });
          },
        },
      }),
    );
    render(
      <EventHeroLoots
        guildId="guild-1"
        eventId="event"
        heroId="target"
        killId="kill"
      />,
      {
        wrapper: await createLootTestWrapper({
          capabilities: [Capability.LOOTLOG_LOOTS_READ],
        }),
      },
    );

    await screen.findAllByTestId("loot-list-item");
    fireEvent.click(
      await screen.findByRole("button", { name: "events.loots.more" }),
    );
    await waitFor(() =>
      expect(screen.getAllByTestId("loot-list-item")).toHaveLength(2),
    );
    expect(
      requests.map((url) => [
        url.pathname,
        url.searchParams.get("heroId"),
        url.searchParams.get("killId"),
        url.searchParams.get("cursor"),
      ]),
    ).toEqual([
      ["/guilds/guild-1/events/event/loots", "target", "kill", null],
      ["/guilds/guild-1/events/event/loots", "target", "kill", "older"],
    ]);
  });
  it("only reports an empty kill after a response", async () => {
    let finish!: (response: Response) => void;

    const pending = new Promise<Response>((resolve) => {
      finish = resolve;
    });

    onTestFinished(
      configureApiClients({
        main: { baseUrl: "https://api.test", fetch: () => pending },
      }),
    );
    render(
      <EventHeroLoots
        guildId="guild-1"
        eventId="event"
        heroId="hero"
        killId="kill"
      />,
      {
        wrapper: await createLootTestWrapper({
          capabilities: [Capability.LOOTLOG_LOOTS_READ],
        }),
      },
    );
    expect(screen.queryByText("events.killDetail.noLoots")).toBeNull();
    finish(Response.json({ items: [], nextCursor: null }));
    await screen.findByText("events.killDetail.noLoots");
  });
});
