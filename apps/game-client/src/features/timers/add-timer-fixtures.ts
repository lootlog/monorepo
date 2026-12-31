import { createTestGuild } from "@/test/guild-fixtures";
import {
  getGetCurrentUserAccessibleGuildsQueryKey,
  type SearchTimersNpcResponseDto,
} from "@lootlog/client/main";
import { setTestRuntimeGame } from "@/test/test-runtime-window";
import { createTimerResponseFixture } from "@/test/timer-fixtures";
import { createTimerHttpFixture } from "@/test/timer-http-fixtures";

export const createAddTimerFixture = ({
  npcResults = [],
  createStatus = 200,
}: {
  npcResults?: SearchTimersNpcResponseDto[];
  createStatus?: number;
} = {}) => {
  const fixture = createTimerHttpFixture((request) =>
    request.method === "POST"
      ? Response.json(createTimerResponseFixture(), { status: createStatus })
      : Response.json(npcResults),
  );

  setTestRuntimeGame();
  fixture.queryClient.setQueryData(
    getGetCurrentUserAccessibleGuildsQueryKey(),
    [createTestGuild()],
  );

  return {
    ...fixture,
    posts: () =>
      fixture.requests.filter((request) => request.method === "POST"),
  };
};
