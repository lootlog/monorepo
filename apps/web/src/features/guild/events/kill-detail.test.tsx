import { Capability } from "@lootlog/schema/permissions";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { configureApiClients } from "@lootlog/client/transport";
import {
  getGetGuildPermissionsQueryKey,
  type KillDetailResponseDto,
} from "@lootlog/client/main";
import { sessionQueryOptions } from "@/hooks/auth/use-session-query";
// @vitest-environment happy-dom

import { initializeTestTranslations } from "@/lib/testing/i18n";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
} from "vitest";
import { KillDetail } from "./kill-detail";

let detail: KillDetailResponseDto;

let state: "success" | "loading" | "error" | "not-found";

let timelineFails: boolean;

let lootsFail: boolean;

async function renderDetail() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });

  onTestFinished(() => client.clear());
  client.setQueryData(sessionQueryOptions.queryKey, {
    data: null,
    error: null,
  });
  client.setQueryData(getGetGuildPermissionsQueryKey({ guildId: "guild-1" }), [
    Capability.LOOTLOG_LOOTS_READ,
  ]);
  onTestFinished(
    configureApiClients({
      main: {
        baseUrl: "https://api.test",
        fetch: (input) => {
          const path = new URL(
            input instanceof Request ? input.url : input.toString(),
          ).pathname;

          if (path.endsWith("/participation-confirmations/pending"))
            return Promise.resolve(
              Response.json({ items: [], expiredItems: [] }),
            );

          if (path.endsWith("/timeline") && timelineFails)
            return Promise.resolve(Response.json({}, { status: 503 }));

          if (path.endsWith("/timeline"))
            return Promise.resolve(
              Response.json([
                {
                  mapId: "map-1",
                  mapName: "Pradawne Wzgórze",
                  numericMapId: 123,
                  assignments: [],
                  gaps: [
                    {
                      id: "gap-1",
                      gapType: "UNASSIGNED",
                      startedAt: "2026-08-12T08:00:00.000Z",
                      endedAt: "2026-08-12T09:00:00.000Z",
                      durationSeconds: 3600,
                    },
                  ],
                },
              ]),
            );

          if (path.endsWith("/loots"))
            return Promise.resolve(
              lootsFail
                ? Response.json({}, { status: 503 })
                : Response.json({ items: [], nextCursor: null }),
            );

          if (path.endsWith("/kills/kill-1")) {
            if (state === "loading") return new Promise<Response>(() => {});

            if (state === "not-found")
              return Promise.resolve(Response.json({}, { status: 404 }));

            return Promise.resolve(
              state === "error"
                ? Response.json({}, { status: 500 })
                : Response.json(detail),
            );
          }

          throw new Error(`Unexpected request: ${path}`);
        },
      },
    }),
  );
  const root = createRootRoute();

  const route = createRoute({
    getParentRoute: () => root,
    path: "/$guildId/events/$eventId/heroes/$heroId/kills/$killId",
    component: KillDetail,
  });

  const router = createRouter({
    routeTree: root.addChildren([route]),
    history: createMemoryHistory({
      initialEntries: ["/guild-1/events/event-1/heroes/hero-1/kills/kill-1"],
    }),
  });

  await router.load();

  const view = render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );

  if (state === "success")
    await screen.findByRole("heading", {
      name: new RegExp(`^${detail.kill.heroNpc.npcName}`),
    });

  return view;
}

await initializeTestTranslations();

beforeEach(() => {
  detail = createDetailData();
  state = "success";
  timelineFails = false;
  lootsFail = false;
});

afterEach(cleanup);

describe("KillDetail states", () => {
  it("renders the loading state", async () => {
    state = "loading";

    const { container } = await renderDetail();

    expect(container.querySelector("[aria-busy='true']")).toBeTruthy();
    expect(screen.queryByText(detail.kill.heroNpc.npcName)).toBeNull();
  });

  it("allows a failed detail request to recover without reporting the kill as missing", async () => {
    state = "error";

    await renderDetail();

    expect(await screen.findByText("events.killDetail.error")).toBeTruthy();
    expect(screen.queryByText("events.killDetail.notFound")).toBeNull();
    expect(
      screen
        .getByRole("button", { name: "events.common.backToHero" })
        .getAttribute("href"),
    ).toBe("/guild-1/events/event-1/heroes/hero-1");

    state = "success";
    fireEvent.click(
      screen.getByRole("button", { name: "common.routeErrors.actions.retry" }),
    );
    expect(
      await screen.findByRole("heading", {
        name: new RegExp(`^${detail.kill.heroNpc.npcName}`),
      }),
    ).toBeTruthy();
  });

  it("reports an unavailable kill separately from a failed request", async () => {
    state = "not-found";
    await renderDetail();
    expect(await screen.findByText("events.killDetail.notFound")).toBeTruthy();
    expect(
      screen.queryByRole("button", {
        name: "common.routeErrors.actions.retry",
      }),
    ).toBeNull();
  });

  it("keeps kill details visible when timeline loading fails and retries that section", async () => {
    timelineFails = true;
    await renderDetail();
    expect(
      await screen.findByText("events.killDetail.mapCoverage.error"),
    ).toBeTruthy();
    expect(
      screen.getByRole("heading", {
        name: new RegExp(`^${detail.kill.heroNpc.npcName}`),
      }),
    ).toBeTruthy();

    timelineFails = false;
    fireEvent.click(
      screen.getByRole("button", { name: "common.actions.retry" }),
    );
    expect(await screen.findByText("Pradawne Wzgórze")).toBeTruthy();
    expect(
      screen.queryByText("events.killDetail.mapCoverage.error"),
    ).toBeNull();
  });

  it("does not turn a failed loot lookup into an empty result and allows recovery", async () => {
    lootsFail = true;
    await renderDetail();
    expect(
      await screen.findByText("events.killDetail.lootsError"),
    ).toBeTruthy();
    expect(screen.queryByText("events.killDetail.noLoots")).toBeNull();

    lootsFail = false;
    fireEvent.click(
      screen.getByRole("button", { name: "common.actions.retry" }),
    );
    expect(await screen.findByText("events.killDetail.noLoots")).toBeTruthy();
  });

  it("caps coverage at maximum even when a later kill was accepted", async () => {
    detail.kill.killedAt = "2026-08-12T11:00:00.000Z";
    detail.kill.respawnDurationSeconds = 7200;
    detail.kill.resolvedAfterMaxSpawnTimeMs = 3600000;
    await renderDetail();
    await screen.findByText("Pradawne Wzgórze");
    expect(screen.getByText("50%")).toBeTruthy();
  });
  it("shows a fixed first-spawn award even when the ordinary rules are advanced", async () => {
    detail.eventConfig = {
      ...detail.eventConfig,
      firstSpawnPoints: 0,
      pointsMultiplier: 2,
    };
    await renderDetail();
    expect(screen.getByText("events.guard.firstSpawnPoints")).toBeTruthy();
    expect(screen.queryByText("events.guard.pointsMultiplier")).toBeNull();
  });
  it("passes manual close and long NPC names to the summary", async () => {
    const longNpcName = "Nadzwyczajnie Długa Nazwa Potulnego Berserkera";
    detail = createDetailData({ isManualClose: true, npcName: longNpcName });

    await renderDetail();

    expect(
      screen.getByRole("heading", { name: new RegExp(`^${longNpcName}`) }),
    ).toBeTruthy();
    expect(
      screen.getByLabelText("events.killDetail.manualCloseTitle"),
    ).toBeTruthy();
  });
});

function createDetailData(
  options: {
    isManualClose?: boolean;
    npcName?: string;
  } = {},
): KillDetailResponseDto {
  return {
    kill: createKill(options),
    eventConfig: {
      scoringMode: "ADVANCED",
      scoringRules: null,
    },
  };
}

function createKill(
  options: {
    isManualClose?: boolean;
    npcName?: string;
  } = {},
) {
  return {
    id: "kill-1",
    heroNpcId: "hero-1",
    timerCreatedById: null,
    timerCreatedBy: null,
    killedAt: "2026-08-12T09:18:12.000Z",
    minSpawnTimeAtKill: "2026-08-12T08:00:00.000Z",
    maxSpawnTimeAtKill: "2026-08-12T10:00:00.000Z",
    respawnDurationSeconds: 4_692,
    windowDurationSeconds: 7_200,
    resolvedAfterMaxSpawnTimeMs: null,
    isManualClose: options.isManualClose ?? false,
    points: [],
    heroNpc: {
      id: "hero-1",
      npcLvl: 284,
      npcId: 123,
      npcName: options.npcName ?? "Potulny Berserker",
      npcIcon: null,
      event: { id: "event-1", name: "Wakacje", world: "tempest" },
    },
  };
}
