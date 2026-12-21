// @vitest-environment happy-dom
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
import { DEFAULT_ADVANCED_EVENT_SCORING_RULES } from "@lootlog/domain/scoring";
import {
  getGetGuildPermissionsQueryKey,
  getGetWorldMapQueryKey,
  getShowEventQueryKey,
} from "@lootlog/client/main";
import { configureApiClients } from "@lootlog/client/transport";
import { createEventOverview } from "@/lib/testing/event";
import { initializeTestTranslations } from "@/lib/testing/i18n";
import { EventCreateDialog } from "./components/dialogs/event-create-dialog";
import { EventEditScoringPage } from "./event-edit-scoring-page";

await initializeTestTranslations();

afterEach(cleanup);

async function renderScoringForm(
  mode: "create" | "edit",
  capability = "LOOTLOG_EVENTS_MANAGE_SCORING",
) {
  const requests: Request[] = [];

  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });

  const event = createEventOverview({
    scoringMode: "ADVANCED",
    scoringRules: DEFAULT_ADVANCED_EVENT_SCORING_RULES,
  });

  client.setQueryData(getGetGuildPermissionsQueryKey({ guildId: "guild-1" }), [
    capability,
  ]);
  client.setQueryData(
    getShowEventQueryKey({ guildId: "guild-1", eventId: "event-1" }),
    event,
  );
  client.setQueryData(getGetWorldMapQueryKey({ npcName: "Boss" }), [
    {
      mapId: 17,
      name: "West",
      width: 32,
      height: 32,
      file: "west.png",
      gateways: [],
      spawns: [{ kind: "HERO", lvl: 50, name: "Boss", pos: [[12, 10]] }],
    },
  ]);
  onTestFinished(() => client.clear());
  onTestFinished(
    configureApiClients({
      main: {
        baseUrl: "https://api.test",
        fetch: async (input, init) => {
          const request = new Request(input, init);

          if (request.method !== "GET") requests.push(request);

          return Response.json(request.method === "GET" ? [] : event);
        },
      },
    }),
  );

  const root = createRootRoute();

  const createRouteDefinition = createRoute({
    getParentRoute: () => root,
    path: "/$guildId/events",
    component: () => <EventCreateDialog open onOpenChange={() => {}} />,
  });

  const editRouteDefinition = createRoute({
    getParentRoute: () => root,
    path: "/$guildId/events/$eventId/edit/scoring",
    component: EventEditScoringPage,
  });

  const detailRouteDefinition = createRoute({
    getParentRoute: () => root,
    path: "/$guildId/events/$eventId",
    component: () => null,
  });

  const router = createRouter({
    routeTree: root.addChildren([
      createRouteDefinition,
      editRouteDefinition,
      detailRouteDefinition,
    ]),
    history: createMemoryHistory({
      initialEntries: [
        mode === "create"
          ? "/guild-1/events"
          : "/guild-1/events/event-1/edit/scoring",
      ],
    }),
  });

  await router.load();
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );

  return requests;
}

async function waitForSave(requests: Request[], mode: "create" | "edit") {
  await waitFor(async () => {
    const last = requests[requests.length - 1];
    expect(last?.method).toBe("PATCH");
    const body = await last?.clone().json();
    expect(body.status).toBe(mode === "create" ? "PUBLISHED" : undefined);
  });
}

async function openWizardScoring(addTarget = false) {
  fireEvent.change(
    screen.getByPlaceholderText("events.createDialog.namePlaceholder"),
    { target: { value: "Event" } },
  );
  fireEvent.change(
    screen.getByPlaceholderText("events.createDialog.worldPlaceholder"),
    { target: { value: "Fobos" } },
  );

  const next = () =>
    fireEvent.click(
      screen.getByRole("button", { name: "events.createDialog.next" }),
    );

  next();

  const names = await screen.findByRole("textbox", {
    name: "events.wizard.names",
  });

  if (addTarget) {
    fireEvent.change(names, { target: { value: "Boss\nboss" } });
    fireEvent.click(screen.getByRole("button", { name: "events.wizard.add" }));
    fireEvent.click(
      screen.getByRole("button", { name: "events.wizard.lookup" }),
    );
    fireEvent.click(
      await screen.findByRole("button", { name: "events.wizard.importAll" }),
    );
  }

  next();
  next();
}

it("saves a reusable template by updating the versioned draft without publishing it", async () => {
  const requests = await renderScoringForm("create", "LOOTLOG_EVENTS_MANAGE");
  await openWizardScoring(true);
  fireEvent.click(
    screen.getByRole("button", { name: "events.createDialog.next" }),
  );
  fireEvent.click(
    await screen.findByRole("button", { name: "events.wizard.templateSave" }),
  );

  await waitFor(async () => {
    const saved = requests[requests.length - 1];
    expect(saved?.method).toBe("PATCH");
    expect(await saved?.clone().json()).toMatchObject({
      status: "DRAFT",
      expectedUpdatedAt: "2026-08-01T12:00:00Z",
      name: "[Szablon] Event",
      heroNpcs: [{ npcName: "Boss", maps: [{ mapId: 17, mapName: "West" }] }],
    });
  });
});

it("publishes a deduplicated draft with server scoring defaults for an event manager", async () => {
  const requests = await renderScoringForm("create", "LOOTLOG_EVENTS_MANAGE");
  await openWizardScoring(true);
  fireEvent.click(
    screen.getByRole("button", { name: "events.createDialog.next" }),
  );
  fireEvent.click(
    await screen.findByRole("button", { name: "events.publish" }),
  );
  await waitForSave(requests, "create");
  const bodies = await Promise.all(requests.map((item) => item.json()));
  expect(bodies[0]).toMatchObject({ status: "DRAFT", world: "Fobos" });
  const published = bodies[bodies.length - 1];
  expect(published).toMatchObject({
    status: "PUBLISHED",
    expectedUpdatedAt: expect.any(String),
    heroNpcs: [
      {
        npcName: "Boss",
        guardMode: "ASSIGNED",
        maps: [{ mapId: 17, mapName: "West" }],
      },
    ],
  });

  for (const body of bodies) {
    expect(body).not.toHaveProperty("scoringMode");
    expect(body).not.toHaveProperty("scoringRules");
    expect(body).not.toHaveProperty("rulebookMarkdown");
    expect(body).not.toHaveProperty("basePointsPerKill");
  }

  expect(published.heroNpcs[0]).not.toHaveProperty("pointsMultiplier");
  expect(published.heroNpcs[0]).not.toHaveProperty("firstSpawnPoints");
});

it.each(["create", "edit"] as const)(
  "blocks the %s request until an emptied scoring condition is corrected",
  async (mode) => {
    const requests = await renderScoringForm(mode);

    if (mode === "create") {
      await openWizardScoring();
      fireEvent.click(
        await screen.findByRole("radio", {
          name: /events.scoring.modeAdvancedTitle/,
        }),
      );
    }

    fireEvent.click(await screen.findByRole("button", { name: /Base 25%/ }));

    const threshold = screen.getByRole("spinbutton", {
      name: "events.scoring.fieldLabel.conditionValue",
    });

    const beforeInvalid = requests.length;
    fireEvent.change(threshold, { target: { value: "" } });

    const saveButton = screen.getByRole("button", {
      name: mode === "create" ? "events.createDialog.next" : "common.save",
    });

    const submit = () => {
      if (mode === "create") {
        fireEvent.click(saveButton);

        return;
      }

      const parentForm = saveButton.closest("form");

      if (!parentForm) throw new Error("Expected the scoring form");

      fireEvent.submit(parentForm);
    };

    submit();
    await screen.findByText("events.scoring.validation.invalidRules");

    expect(requests).toHaveLength(beforeInvalid);

    fireEvent.change(threshold, { target: { value: "30" } });
    submit();

    if (mode === "create")
      fireEvent.click(
        await screen.findByRole("button", { name: "events.publish" }),
      );

    await waitForSave(requests, mode);

    const request = requests[requests.length - 1];

    if (!request) throw new Error("Expected the scoring mutation");

    expect(request.method).toBe("PATCH");

    const drafts = await Promise.all(
      requests.slice(0, -1).map((item) => item.json()),
    );

    expect(drafts.length > 0).toBe(mode === "create");
    expect(drafts.every((body) => body.status === "DRAFT")).toBe(true);
    expect(await request.json()).toEqual(
      expect.objectContaining({
        scoringMode: "ADVANCED",
        scoringRules: {
          ...DEFAULT_ADVANCED_EVENT_SCORING_RULES,
          rules: DEFAULT_ADVANCED_EVENT_SCORING_RULES.rules.map((rule) =>
            rule.id === "base-25"
              ? {
                  ...rule,
                  conditions: [
                    {
                      type: "NUMERIC",
                      factor: "trackingDurationPercentage",
                      operator: ">=",
                      value: 30,
                    },
                  ],
                }
              : rule,
          ),
        },
      }),
    );
  },
);
