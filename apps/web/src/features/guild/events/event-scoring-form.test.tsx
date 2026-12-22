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
  getShowEventQueryKey,
} from "@lootlog/client/main";
import { configureApiClients } from "@lootlog/client/transport";
import { createEventOverview } from "@/lib/testing/event";
import { initializeTestTranslations } from "@/lib/testing/i18n";
import { EventEditScoringPage } from "./event-edit-scoring-page";

await initializeTestTranslations();

afterEach(cleanup);

async function renderScoringForm() {
  const requests: Request[] = [];

  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });

  const event = createEventOverview({
    scoringMode: "ADVANCED",
    scoringRules: DEFAULT_ADVANCED_EVENT_SCORING_RULES,
  });

  client.setQueryData(getGetGuildPermissionsQueryKey({ guildId: "guild-1" }), [
    "LOOTLOG_EVENTS_MANAGE_SCORING",
  ]);
  client.setQueryData(
    getShowEventQueryKey({ guildId: "guild-1", eventId: "event-1" }),
    event,
  );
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

  const editRouteDefinition = createRoute({
    getParentRoute: () => root,
    path: "/$guildId/events/$eventId/edit/scoring",
    component: EventEditScoringPage,
  });

  const router = createRouter({
    routeTree: root.addChildren([editRouteDefinition]),
    history: createMemoryHistory({
      initialEntries: ["/guild-1/events/event-1/edit/scoring"],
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

it("blocks saving until an emptied scoring condition is corrected", async () => {
  const requests = await renderScoringForm();
  fireEvent.click(await screen.findByRole("button", { name: /Base 25%/ }));

  const threshold = screen.getByRole("spinbutton", {
    name: "events.scoring.fieldLabel.conditionValue",
  });

  fireEvent.change(threshold, { target: { value: "" } });

  const form = screen
    .getByRole("button", { name: "common.save" })
    .closest("form");

  if (!form) throw new Error("Expected the scoring form");

  fireEvent.submit(form);
  await screen.findByText("events.scoring.validation.invalidRules");
  expect(requests).toHaveLength(0);

  fireEvent.change(threshold, { target: { value: "30" } });
  fireEvent.submit(form);
  await waitFor(() => expect(requests).toHaveLength(1));

  expect(requests[0]?.method).toBe("PATCH");
  expect(await requests[0]?.json()).toEqual(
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
});
