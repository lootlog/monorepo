import {
  getUsersControllerGetCurrentUserAccessibleGuildsQueryKey,
  type SearchTimersNpcResponseDtoOutput,
} from "@lootlog/client/main";
import { setTestRuntimeGame } from "@/test/test-runtime-window";
import {
  createTimerGuildFixture,
  createTimerResponseFixture,
} from "@/test/timer-fixtures";
import { createTimerHttpFixture } from "@/test/timer-http-fixtures";

export const createAddTimerFixture = ({
  npcResults = [],
  createStatus = 200,
}: {
  npcResults?: SearchTimersNpcResponseDtoOutput[];
  createStatus?: number;
} = {}) => {
  const fixture = createTimerHttpFixture((request) =>
    request.method === "POST"
      ? Response.json(createTimerResponseFixture(), { status: createStatus })
      : Response.json(npcResults),
  );

  setTestRuntimeGame();
  fixture.queryClient.setQueryData(
    getUsersControllerGetCurrentUserAccessibleGuildsQueryKey(),
    [createTimerGuildFixture()],
  );

  return {
    ...fixture,
    posts: () =>
      fixture.requests.filter((request) => request.method === "POST"),
  };
};
