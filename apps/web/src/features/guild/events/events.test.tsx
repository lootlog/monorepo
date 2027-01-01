// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  getGetGuildPermissionsQueryKey,
  getListPinnedEventsQueryKey,
} from "@lootlog/client/main";
import { configureApiClients } from "@lootlog/client/transport";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, it, expect, onTestFinished, vi } from "vitest";
import { createOrganizationTestWrapper } from "@/lib/testing/router";
import { initializeTestTranslations } from "@/lib/testing/i18n";
import { stubResultsTableViewport } from "@/lib/testing/viewport";
import { Events } from "./events";

await initializeTestTranslations();

const wrapper = await createOrganizationTestWrapper();

const guildId = "guild-1";

const start = "2020-05-01T10:00:00.000Z";

const live = {
  guildId,
  id: "live",
  name: "Zima",
  world: "fobos",
  status: "PUBLISHED",
  active: true,
  startsAt: start,
  createdAt: start,
  updatedAt: start,
  endsAt: null,
  heroNpcs: [
    {
      id: "hero",
      npcName: "Kotołak",
      npcId: null,
      npcLvl: null,
      npcIcon: null,
    },
  ],
};

const archive = {
  ...live,
  id: "old",
  name: "Wiosna",
  active: false,
  status: "ARCHIVED",
  heroNpcs: [],
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function showEvents(gapCount = 0) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });

  onTestFinished(() => client.clear());
  client.setQueryData(getGetGuildPermissionsQueryKey({ guildId }), []);
  client.setQueryData(getListPinnedEventsQueryKey({ guildId }), []);
  const requests: URL[] = [];
  onTestFinished(
    configureApiClients({
      main: {
        baseUrl: "https://api.test",
        fetch: (input) => {
          requests.push(
            new URL(input instanceof Request ? input.url : input.toString()),
          );

          return Promise.resolve(
            Response.json([
              archive,
              {
                ...live,
                activeWindows: 4,
                ...(gapCount > 0 && {
                  targetTimers: [
                    {
                      heroId: "hero",
                      minSpawnTime: "2020-05-01T10:00:00.000Z",
                      maxSpawnTime: "2099-05-01T11:00:00.000Z",
                      gapCount,
                    },
                  ],
                }),
                gapCount,
                memberCount: 7,
                myPlace: null,
              },
            ]),
          );
        },
      },
    }),
  );
  render(
    <QueryClientProvider client={client}>
      <Events />
    </QueryClientProvider>,
    { wrapper },
  );
  await screen.findByText("Zima");

  return requests;
}

it("presents active figures alongside the archive and searches by target without fetching details", async () => {
  stubResultsTableViewport();
  const requests = await showEvents();
  const table = screen.getByRole("table");
  expect(within(table).getByText("Wiosna")).toBeTruthy();
  expect(within(table).queryByText("Zima")).toBeNull();
  expect(screen.getByText("events.list.unranked")).toBeTruthy();
  expect(screen.getByText("0", { selector: "dd" })).toBeTruthy();
  expect(screen.getByText("4")).toBeTruthy();
  expect(screen.getByText("7")).toBeTruthy();
  expect(
    screen
      .getByRole("link", { name: "events.list.guard" })
      .getAttribute("href"),
  ).toBe("/guild-1/events/live/respawn-watch");
  fireEvent.change(screen.getByRole("searchbox"), {
    target: { value: " KOTOLAK " },
  });
  expect(screen.queryByRole("table")).toBeNull();
  expect(screen.getByText("Zima")).toBeTruthy();
  expect(requests).toHaveLength(1);
  expect(requests[0]?.searchParams.get("includeStats")).toBe("true");
});

it("keeps historical event links reachable as tiles at narrow widths", async () => {
  await showEvents(2);
  expect(screen.getByText("events.heroes.untilMax")).toBeTruthy();
  expect(screen.getByText("1")).toBeTruthy();
  expect(
    screen
      .getByRole("link", { name: "events.list.showGaps" })
      .getAttribute("href"),
  ).toBe("/guild-1/events/live/respawn-watch?filter=gaps");
  expect(screen.queryByRole("table")).toBeNull();
  expect(
    screen.getByRole("link", { name: /Wiosna/ }).getAttribute("href"),
  ).toBe("/guild-1/events/old");
});
