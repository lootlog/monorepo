import { CHAT_APPEARANCE_READABLE_PRESET } from "@lootlog/schema/chat-appearance";
import {
  getGetCurrentUserAccessibleGuildsQueryKey,
  getGetUserPreferencesQueryKey,
  type UserPreferencesResponseDto,
} from "@lootlog/client/main";
import { QueryClient } from "@tanstack/react-query";
import { createQueryClientWrapper } from "./query-client-wrapper";
import { configureApiClients } from "@lootlog/client/transport";
import { queryKeys } from "@/lib/query-keys";
import { settingsPatchQueue } from "@/lib/settings-persistence/settings-patch-client";
import {
  createTimerResponseFixture,
  createTimerHistoryFixture,
} from "./timer-fixtures";

export const createTimerHttpFixture = (
  respond?: (request: Request) => Response | Promise<Response>,
) => {
  settingsPatchQueue.reset();
  const requests: Request[] = [];

  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false },
    },
  });

  queryClient.setQueryData(getGetCurrentUserAccessibleGuildsQueryKey(), []);

  const preferences: UserPreferencesResponseDto = {
    userId: "user-1",
    guildsOrder: [],
    hiddenGuildIds: [],
    theme: "default",
    chatAppearance: { ...CHAT_APPEARANCE_READABLE_PRESET },
    mutes: { players: [], npcs: [] },
  };

  queryClient.setQueryData(getGetUserPreferencesQueryKey(), preferences);
  const history = createTimerHistoryFixture();

  const restored = createTimerResponseFixture({
    timerKey: history.timerKey,
    npcId: history.npcId,
  });

  queryClient.setQueryData(queryKeys.timers("luvia"), []);

  const restoreApi = configureApiClients({
    main: {
      baseUrl: "https://api.example.test",
      fetch: (input, init) => {
        const request = new Request(input, init);
        requests.push(request);

        return Promise.resolve(
          respond
            ? respond(request)
            : Response.json(request.method === "POST" ? restored : [history]),
        );
      },
    },
  });

  return {
    queryClient,
    wrapper: createQueryClientWrapper(queryClient),
    requests,
    history,
    restored,
    cleanup: () => {
      settingsPatchQueue.reset();
      queryClient.clear();
      restoreApi();
    },
  };
};
