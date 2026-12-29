import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type { ServerEventPayload } from "@lootlog/protocol/realtime";
import { getGetHeroRunsQueryKey, getHeroRuns } from "@lootlog/client/main";
import { configureApiClients } from "@lootlog/client/transport";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { expect, it, onTestFinished } from "vitest";
import { sessionQueryOptions } from "@/hooks/auth/use-session-query";
import { storeGuildWorld } from "@/hooks/context/use-guild-world";
import { GatewayProvider } from "@/contexts/gateway-provider";
import translations from "@/i18n/translations/hero-runs.json";
import { socket } from "@/lib/gateway-client";
import { initializeTestTranslations } from "@/lib/testing/i18n";
import { createOrganizationTestWrapper } from "@/lib/testing/router";
import { HeroesSocketSubscription } from "@/features/guild/hero-sightings/heroes-socket-subscription";
import { HeroRunsNow } from "./hero-runs-now";

const guildId = "guild-authorized";

type Run = ServerEventPayload<"hero-run.updated">;

const play = async (
  action: "starts" | "visits" | "detects" | "interrupts" | "takes",
  world: string,
) => {
  await act(async () => {
    await promisify(execFile)(
      "bunx",
      [
        "vitest",
        "run",
        "--config",
        "vitest.hero-search.config.ts",
        "-t",
        "^" + action + " ",
      ],
      {
        cwd: "../game-client",
        env: {
          ...process.env,
          HERO_SEARCH_WORLD: world,
          HERO_SEARCH_PLAYER: action === "takes" ? "partner" : "caller",
        },
      },
    );
  });
};

const openBoard = async (world: string) => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });

  onTestFinished(() => {
    cleanup();
    socket.removeAllListeners();
    client.clear();
    storeGuildWorld(guildId, null);
  });
  onTestFinished(
    configureApiClients({
      main: {
        baseUrl: import.meta.env.VITE_API_URL,
        getHeaders: () => ({
          authorization: "Bearer validated-by-forward-auth",
          "x-auth-user-id": "partner",
          "x-auth-discord-id": "discord-partner",
        }),
      },
    }),
  );
  storeGuildWorld(guildId, world);
  client.setQueryData([...sessionQueryOptions.queryKey], {
    data: { user: { id: "partner" } },
  });
  await initializeTestTranslations({
    "heroRuns.empty": translations.empty,
    "heroRuns.runners": translations.runners,
    "heroRuns.progress": translations.progress,
    "heroRuns.groups.running": translations.groups.running,
    "heroRuns.checked": translations.checked,
    "heroRuns.left": translations.left,
    "heroRuns.groups.paused": translations.groups.paused,
  });
  const Wrapper = await createOrganizationTestWrapper("/" + guildId);

  const joined = new Promise<readonly string[]>((resolve, reject) => {
    socket.on("join", ({ guildIds }) => resolve(guildIds));
    socket.on("disconnect", () =>
      reject(new Error("Disconnected before joining")),
    );
  });

  render(
    <QueryClientProvider client={client}>
      <Wrapper>
        <GatewayProvider>
          <HeroesSocketSubscription />
          <HeroRunsNow search="" onClear={() => undefined} />
        </GatewayProvider>
      </Wrapper>
    </QueryClientProvider>,
  );

  expect(await joined).toContain(guildId);
  await screen.findByText(translations.empty);
  expect(
    client.getQueryData(getGetHeroRunsQueryKey({ guildId }, { world })),
  ).toEqual([]);

  const updates: Run[] = [];
  socket.on("hero-run.updated", (run) => {
    if (
      run.guildId === guildId &&
      run.world === world &&
      run.hero.name === "Mietek Żul"
    )
      updates.push(run);
  });

  return updates;
};

const checkedMaps = (run: Run) =>
  run.maps.filter((map) => map.visitedAt !== null);

it("shows the game runner and first checked spawn on an already open teammate board", async () => {
  const updates = await openBoard("aldous");
  await play("starts", "aldous");
  await screen.findByText("Mapy 0/32");
  expect(updates.some((run) => checkedMaps(run).length === 0)).toBe(true);
  const runners = screen.getByRole("list", { name: translations.runners });
  expect(within(runners).getByText("Authorized member")).toBeTruthy();
  await play("visits", "aldous");
  await screen.findByText("Mapy 1/32");
  expect(updates.some((run) => checkedMaps(run).length === 1)).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: /Mietek Żul/ }));
  const checked = within(screen.getByRole("list", { name: /Sprawdzone/ }));
  expect(checked.getByText("Mapa 1")).toBeTruthy();
  expect(checked.getByText("Authorized member")).toBeTruthy();
  expect(await checked.findByText("(1, 1)")).toBeTruthy();
});

it("credits the first two full maps automatically and keeps the first nine visits when another player takes over", async () => {
  const world = "fobos";
  const updates = await openBoard(world);
  await play("detects", world);
  await screen.findByText("Mapy 2/32");
  const started = updates[0];

  if (!started) throw new Error("Missing automatic search event");
  expect(
    checkedMaps(started)
      .map((map) => map.mapId)
      .sort((a, b) => a - b),
  ).toEqual([1, 2]);
  expect(
    within(screen.getByRole("list", { name: translations.runners })).getByText(
      "Authorized member",
    ),
  ).toBeTruthy();

  await play("interrupts", world);

  const pausedGroup = await screen.findByRole("region", {
    name: /Do wznowienia/,
  });

  expect(within(pausedGroup).getByText("Mapy 9/32")).toBeTruthy();
  const stopped = updates.find((run) => run.outcome === "INTERRUPTED");

  if (!stopped) throw new Error("Missing interruption");
  expect(stopped.id).toBe(started.id);
  const firstNine = checkedMaps(stopped);
  expect(firstNine).toHaveLength(9);

  await play("takes", world);

  const active = within(
    await screen.findByRole("region", { name: /Trwające poszukiwania/ }),
  );

  await active.findByText("Mapy 10/32");

  const runners = within(
    active.getByRole("list", { name: translations.runners }),
  );

  expect(runners.getByText("Partner")).toBeTruthy();
  expect(runners.queryByText("Authorized member")).toBeNull();

  fireEvent.click(active.getByRole("button", { name: /Mietek Żul/ }));
  const checked = within(active.getByRole("list", { name: /Sprawdzone/ }));
  await checked.findByText("(28, 1)");
  const rows = checked.getAllByRole("listitem");

  for (let id = 1; id <= 10; id++) {
    const row = rows.find((item) => within(item).queryByText("Mapa " + id));

    if (!row) throw new Error("Missing visited map " + id);
    expect(
      within(row).getByText(id === 10 ? "Partner" : "Authorized member"),
    ).toBeTruthy();
  }

  expect(
    active.getByRole("list", { name: "Do sprawdzenia (22)" }),
  ).toBeTruthy();

  const resumed = updates.find((run) => checkedMaps(run).length === 10);

  if (!resumed) throw new Error("Missing takeover event");
  expect(resumed.id).toBe(started.id);
  expect(resumed.revision).toBeGreaterThan(stopped.revision);
  expect(resumed.maps).toEqual(expect.arrayContaining(firstNine));
  expect(await getHeroRuns({ guildId }, { world })).toEqual([resumed]);
});
