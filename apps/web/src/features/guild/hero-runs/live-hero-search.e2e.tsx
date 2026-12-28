import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { getGetHeroRunsQueryKey } from "@lootlog/client/main";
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

const world = "aldous";

const play = async (action: "starts" | "visits") => {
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
      { cwd: "../game-client" },
    );
  });
};

it("shows the game runner and first checked spawn on an already open teammate board", async () => {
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

  const progress: number[] = [];
  socket.on("hero-run.updated", (run) => {
    if (
      run.guildId === guildId &&
      run.world === world &&
      run.hero.name === "Mietek Żul"
    )
      progress.push(run.maps.filter((map) => map.visitedAt !== null).length);
  });
  await play("starts");
  await screen.findByText("Mapy 0/32");
  expect(progress).toContain(0);
  const runners = screen.getByRole("list", { name: translations.runners });
  expect(within(runners).getByText("Authorized member")).toBeTruthy();
  await play("visits");
  await screen.findByText("Mapy 1/32");
  expect(progress).toContain(1);
  fireEvent.click(screen.getByRole("button", { name: /Mietek Żul/ }));
  const checked = within(screen.getByRole("list", { name: /Sprawdzone/ }));
  expect(checked.getByText("Mapa 1")).toBeTruthy();
  expect(checked.getByText("Authorized member")).toBeTruthy();
  expect(await checked.findByText("(1, 1)")).toBeTruthy();
});
