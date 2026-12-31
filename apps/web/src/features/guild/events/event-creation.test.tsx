// @vitest-environment happy-dom
import { Capability } from "@lootlog/schema/permissions";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, onTestFinished } from "vitest";
import { getGetGuildPermissionsQueryKey } from "@lootlog/client/main";
import { configureApiClients } from "@lootlog/client/transport";
import { createEventOverview } from "@/lib/testing/event";
import { initializeTestTranslations } from "@/lib/testing/i18n";
import { EventCreateDialog } from "./components/dialogs/event-create-dialog";
import { EventHeader } from "./components/header/event-header";

await initializeTestTranslations();

afterEach(cleanup);

const hero = {
  id: "hero-1",
  npcId: 70,
  npcName: "Boss",
  npcLvl: 50,
  npcIcon: null,
};

const earlierEvent = createEventOverview({
  startsAt: "2026-07-01T10:00:00Z",
  basePointsPerKill: 4,
  rulebookMarkdown: "Regulamin",
  heroNpcs: [hero],
});

const westMap = { mapId: 17, mapName: "West" };

const responses = new Map<string, object>(
  Object.entries({
    "/guilds/guild-1/events": [earlierEvent],
    "/guilds/guild-1/events/event-1": earlierEvent,
    "/guilds/guild-1/events/event-1/maps": {
      id: earlierEvent.id,
      heroNpcs: [
        {
          ...hero,
          locations: [],
          maps: [
            { id: "map-1", ...westMap, locationId: null, assignedMembers: [] },
          ],
        },
      ],
    },
    "/maps/world": [
      {
        mapId: 17,
        name: "West",
        width: 32,
        height: 32,
        file: "west.png",
        gateways: [],
        revision: "1",
        spawns: [{ kind: "HERO", lvl: 50, name: "Boss", pos: [[12, 10]] }],
      },
    ],
  }),
);

async function renderEvents(path: string, capabilities: Capability[]) {
  const requests: Request[] = [];

  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });

  client.setQueryData(
    getGetGuildPermissionsQueryKey({ guildId: "guild-1" }),
    capabilities,
  );
  onTestFinished(() => client.clear());
  onTestFinished(
    configureApiClients({
      main: {
        baseUrl: "https://api.test",
        fetch: async (input, init) => {
          const request = new Request(input, init);

          if (request.method !== "GET") {
            requests.push(request);

            return Response.json(earlierEvent);
          }

          return Response.json(
            responses.get(new URL(request.url).pathname) ?? [],
          );
        },
      },
    }),
  );

  const root = createRootRoute();

  const listRoute = createRoute({
    getParentRoute: () => root,
    path: "/$guildId/events",
    component: () => <EventCreateDialog open onOpenChange={() => {}} />,
  });

  const detailRoute = createRoute({
    getParentRoute: () => root,
    path: "/$guildId/events/$eventId",
    component: () => <EventHeader />,
  });

  const router = createRouter({
    routeTree: root.addChildren([listRoute, detailRoute]),
    history: createMemoryHistory({ initialEntries: [path] }),
  });

  await router.load();
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );

  return requests;
}

const createButton = () =>
  screen.getByRole("button", { name: "events.create" });

it("creates a published event with deduplicated targets, their known maps and server scoring defaults", async () => {
  const requests = await renderEvents("/guild-1/events", [
    Capability.LOOTLOG_EVENTS_MANAGE,
  ]);

  fireEvent.click(createButton());
  await screen.findByText("events.createDialog.nameRequired");
  expect(requests).toHaveLength(0);

  fireEvent.change(screen.getByLabelText("events.createDialog.nameLabel"), {
    target: { value: "Event" },
  });
  fireEvent.change(screen.getByLabelText("events.createDialog.worldLabel"), {
    target: { value: "Fobos" },
  });
  fireEvent.paste(screen.getByLabelText("events.createDialog.targets"), {
    clipboardData: { getData: () => "Boss\nboss" },
  });
  await waitFor(() => expect(createButton()).toHaveProperty("disabled", false));
  fireEvent.click(createButton());
  await waitFor(() => expect(requests).toHaveLength(1));

  const body = await requests[0]?.json();
  expect(body).toMatchObject({
    status: "PUBLISHED",
    world: "Fobos",
    heroNpcs: [{ npcName: "Boss", maps: [westMap] }],
  });
  expect(body.heroNpcs).toHaveLength(1);

  for (const field of ["scoringMode", "scoringRules", "rulebookMarkdown"])
    expect(body).not.toHaveProperty(field);

  expect(body.heroNpcs[0]).not.toHaveProperty("pointsMultiplier");
});

it("creates a permanent guard without an end date or signups", async () => {
  const requests = await renderEvents("/guild-1/events", [
    Capability.LOOTLOG_EVENTS_MANAGE,
  ]);

  fireEvent.change(screen.getByLabelText("events.createDialog.nameLabel"), {
    target: { value: "Tytani" },
  });
  fireEvent.change(screen.getByLabelText("events.createDialog.worldLabel"), {
    target: { value: "Fobos" },
  });
  fireEvent.paste(screen.getByLabelText("events.createDialog.targets"), {
    clipboardData: { getData: () => "Boss\nInny" },
  });
  fireEvent.click(
    await screen.findByRole("button", { name: "events.kind.PERMANENT" }),
  );
  expect(screen.queryByLabelText("events.createDialog.endsAtLabel")).toBeNull();
  await waitFor(() => expect(createButton()).toHaveProperty("disabled", false));
  fireEvent.click(createButton());
  await waitFor(() => expect(requests).toHaveLength(1));

  const body = await requests[0]?.json();
  expect(body).not.toHaveProperty("endsAt");
  expect(body.heroNpcs).toMatchObject([
    { guardMode: "AUTOMATIC", rollover: "KEEP" },
    { guardMode: "AUTOMATIC", rollover: "KEEP" },
  ]);
});

it("saves a draft that reuses an earlier event without its schedule", async () => {
  const requests = await renderEvents("/guild-1/events", [
    Capability.LOOTLOG_EVENTS_MANAGE,
    Capability.LOOTLOG_EVENTS_MANAGE_SCORING,
  ]);

  fireEvent.change(screen.getByLabelText("events.createDialog.nameLabel"), {
    target: { value: "Zima 2026" },
  });
  fireEvent.click(await screen.findByLabelText("events.createDialog.source"));

  const earlier = await screen.findByRole("option", { name: /Wakacje 2026/ });
  fireEvent.pointerDown(earlier);
  fireEvent.click(earlier);
  await screen.findByText("events.createDialog.sourceCopied");
  fireEvent.click(
    screen.getByRole("button", { name: "events.createDialog.saveDraft" }),
  );
  await waitFor(() => expect(requests).toHaveLength(1));

  const body = await requests[0]?.json();
  expect(body).toMatchObject({
    status: "DRAFT",
    name: "Zima 2026",
    basePointsPerKill: 4,
    rulebookMarkdown: "Regulamin",
    heroNpcs: [{ npcId: 70, maps: [westMap] }],
  });
  expect(body.startsAt).not.toBe(earlierEvent.startsAt);
});

it("saves an existing event as an unpublished template", async () => {
  const requests = await renderEvents("/guild-1/events/event-1", [
    Capability.LOOTLOG_EVENTS_MANAGE,
  ]);

  fireEvent.click(
    await screen.findByRole("button", { name: "events.header.manage" }),
  );
  fireEvent.click(
    await screen.findByRole("menuitem", { name: "events.saveAsTemplate" }),
  );
  await waitFor(() => expect(requests).toHaveLength(1));

  expect(requests[0]?.method).toBe("POST");
  expect(await requests[0]?.json()).toMatchObject({
    status: "DRAFT",
    name: "[Szablon] Wakacje 2026",
    heroNpcs: [{ npcId: 70, maps: [westMap] }],
  });
});
