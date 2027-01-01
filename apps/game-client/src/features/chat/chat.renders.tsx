import { createTestGuild } from "@/test/guild-fixtures";
import { createUserPreferences } from "@/test/user-preferences-fixtures";
import { Capability } from "@lootlog/schema/permissions";
import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import {
  getGetGuildPermissionsQueryKey,
  getGetCurrentMemberQueryKey,
  getGetCurrentUserAccessibleGuildsQueryKey,
  getGetUserPreferencesQueryKey,
} from "@lootlog/client/main";
import { useChatStore } from "@/store/chat.store";
import { useWindowsStore } from "@/store/windows.store";
import {
  createChatCharacter,
  createChatMember,
  createChatMessage,
} from "@/test/chat-fixtures";
import { createRealtimeTest } from "@/test/realtime-test";
import { measureRenders } from "@/test/render-scenario";
import { setTestRuntimeGame } from "@/test/test-runtime-window";
import { CHAT_VISIBLE_MESSAGE_LIMIT } from "./chat.helpers";
import { Chat } from "./chat";

const HISTORY_START_MS = Date.parse("2026-04-22T10:00:00.000Z");

const GUILDS = [
  createTestGuild("guild-1", "Guild"),
  createTestGuild("guild-2", "Second guild"),
];

const historyMessage = (index: number) =>
  createChatMessage({
    id: `history-${index}`,
    senderId: `sender-${index % 7}`,
    characterData: createChatCharacter({ nick: `Hero ${index % 7}` }),
    message:
      index % 5 === 0 ? `@Hero 2 Historia ${index}` : `Historia ${index}`,
    timestamp: new Date(HISTORY_START_MS + index * 1_000).toISOString(),
  });

it("chat transcript receives another unread message on a full history", async () => {
  const harness = createRealtimeTest();

  const history = Array.from({ length: CHAT_VISIBLE_MESSAGE_LIMIT }, (_, i) =>
    historyMessage(i),
  );

  harness.chatHistoryRequest.mockImplementation((input) =>
    Promise.resolve(
      Response.json(
        String(input instanceof Request ? input.url : input).includes(
          "/guilds/guild-1/",
        )
          ? history
          : [],
      ),
    ),
  );
  useChatStore.setState(useChatStore.getInitialState(), true);
  setTestRuntimeGame({ hero: { accountId: "1", characterId: "1" } });
  harness.queryClient.setQueryData(
    getGetCurrentUserAccessibleGuildsQueryKey(),
    GUILDS,
  );
  harness.queryClient.setQueryData(
    getGetUserPreferencesQueryKey(),
    createUserPreferences(),
  );

  for (const { id: guildId } of GUILDS) {
    harness.queryClient.setQueryData(
      getGetGuildPermissionsQueryKey({ guildId }),
      [Capability.LOOTLOG_CHAT_READ, Capability.LOOTLOG_CHAT_WRITE],
    );
    harness.queryClient.setQueryData(
      getGetCurrentMemberQueryKey({ guildId }),
      createChatMember(),
    );
  }

  useWindowsStore.getState().setOpen("chat", true);

  render(<Chat />, { wrapper: harness.wrapper });
  harness.open();
  await harness.join(GUILDS.map((guild) => guild.id));
  await screen.findByText(`Historia ${CHAT_VISIBLE_MESSAGE_LIMIT - 1}`);

  const receive = (index: number) =>
    harness.receive({
      v: 1,
      type: "chat.created",
      data: { organizationId: "guild-1", payload: historyMessage(index) },
    });

  await receive(CHAT_VISIBLE_MESSAGE_LIMIT);

  await measureRenders("chat-transcript-append", () =>
    receive(CHAT_VISIBLE_MESSAGE_LIMIT + 1),
  );

  expect(
    screen.getByText(`Historia ${CHAT_VISIBLE_MESSAGE_LIMIT + 1}`),
  ).toBeInTheDocument();
});
