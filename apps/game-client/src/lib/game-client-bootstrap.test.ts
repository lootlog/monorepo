import { QueryClient } from "@tanstack/react-query";
import { afterEach, expect, it } from "vitest";
import {
  type GameClientBootstrapResponseDtoOutput,
  getGuildsControllerGetGuildPermissionsQueryKey,
  getUsersControllerGetCurrentUserAccessibleGuildsQueryKey,
  getUsersControllerGetUserPreferencesQueryKey,
} from "@lootlog/client/main";
import { configureApiClients } from "@lootlog/client/transport";
import { useGameStore } from "@/store/game.store";
import { useGlobalStore } from "@/store/global.store";
import { setTestRuntimeGame } from "@/test/test-runtime-window";
import {
  readGameClientBootstrap,
  startGameClientBootstrap,
} from "./game-client-bootstrap";

const guild = {
  id: "guild-1",
  name: "Test guild",
  icon: null,
  vanityUrl: null,
  ownerId: "discord-1",
  publicStatsCardEnabled: false,
  hasLootlogAccess: true,
  isAccessDataStale: false,
};

const bootstrap: GameClientBootstrapResponseDtoOutput = {
  accessibleGuilds: [guild],
  guildPermissions: null,
  userPreferences: null,
  lootlogConfig: null,
  settingsDocuments: null,
  guildTimerDocuments: null,
  organizationAnnouncements: null,
  characterAura: null,
  characterAuras: null,
};

afterEach(() => {
  useGameStore.setState({ game: null });
  useGlobalStore.setState({ gameState: { gameInitialized: false } });
});

it("leaves an unavailable part, and every later refetch, to the query's own endpoint", async () => {
  const requests: string[] = [];

  const restore = configureApiClients({
    main: {
      baseUrl: "https://api.example.test",
      fetch: async (input, init) => {
        const request = new Request(input, init);
        requests.push(new URL(request.url).search);

        return Response.json(bootstrap);
      },
    },
  });

  const client = new QueryClient();
  const stop = startGameClientBootstrap(client);
  const guildsKey = getUsersControllerGetCurrentUserAccessibleGuildsQueryKey();
  const preferencesKey = getUsersControllerGetUserPreferencesQueryKey();

  try {
    const startup = Promise.all([
      readGameClientBootstrap("accessibleGuilds", guildsKey),
      readGameClientBootstrap("userPreferences", preferencesKey),
    ]);

    setTestRuntimeGame({ hero: { accountId: "202", characterId: "7" } });
    useGlobalStore.setState({ gameState: { gameInitialized: true } });

    expect(await startup).toEqual([[guild], undefined]);
    expect(requests).toEqual(["?gameAccountId=202&characterId=7"]);
    expect(client.getQueryData(guildsKey)).toEqual([guild]);
    expect(client.getQueryData(preferencesKey)).toBeUndefined();
    expect(
      await readGameClientBootstrap("accessibleGuilds", guildsKey),
    ).toBeUndefined();
  } finally {
    stop();
    restore();
    client.clear();
  }
});

it("answers a guild's permissions query only for guilds the bootstrap read", async () => {
  const restore = configureApiClients({
    main: {
      baseUrl: "https://api.example.test",
      fetch: async () =>
        Response.json({
          ...bootstrap,
          accessibleGuilds: [guild, { ...guild, id: "guild-2" }],
          guildPermissions: { "guild-1": ["LOOTLOG_ACCESS"] },
        }),
    },
  });

  const client = new QueryClient();
  const stop = startGameClientBootstrap(client);

  const readKey = getGuildsControllerGetGuildPermissionsQueryKey({
    guildId: "guild-1",
  });

  const failedKey = getGuildsControllerGetGuildPermissionsQueryKey({
    guildId: "guild-2",
  });

  try {
    const startup = Promise.all([
      readGameClientBootstrap("guildPermissions", readKey),
      readGameClientBootstrap("guildPermissions", failedKey),
    ]);

    setTestRuntimeGame({ hero: { accountId: "202", characterId: "7" } });
    useGlobalStore.setState({ gameState: { gameInitialized: true } });

    expect(await startup).toEqual([["LOOTLOG_ACCESS"], undefined]);
    expect(client.getQueryData(failedKey)).toBeUndefined();
  } finally {
    stop();
    restore();
    client.clear();
  }
});
