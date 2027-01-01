import type { SettingsDocuments } from "@/lib/settings-persistence/settings-documents";
import type { ReactElement } from "react";
import { getCurrentSettingsDocumentsQueryKey } from "@/lib/settings-persistence/settings-patch-client";
import { createChatTestWrapper } from "../chat-test-wrapper";
import { ChatTranscriptPopups } from "./chat-transcript-popups";
import { createGuildPreferencesTest } from "@/test/guild-preferences-test";
import userEvent from "@testing-library/user-event";
import {
  act,
  fireEvent,
  render as renderUi,
  screen,
  waitFor,
} from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MessageType } from "@/api/chat.api";
import type {
  ChatMessageResponseDto as ChatMessageType,
  MemberSummaryResponseDto as GuildMember,
} from "@lootlog/client/main";

import { ChatNpcMessage } from "./chat-npc-message";
import { useNotificationsStore } from "@/store/notifications.store";

const render = (ui: ReactElement) =>
  renderUi(ui, { wrapper: createChatTestWrapper().wrapper });

const makeChatMessage = (
  overrides?: Partial<ChatMessageType>,
): ChatMessageType => ({
  id: "message-1",
  guildId: "guild-1",
  message: "",
  senderId: "user-1",
  timestamp: "2026-01-01T10:00:00.000Z",
  type: MessageType.NPC,
  characterData: {
    nick: "Hero",
    id: 1,
    acc: 1,
    lvl: 100,
    prof: "w",
    icon: "hero.png",
  },
  npc: {
    id: 10,
    name: "Hydra",
    icon: "npc.png",
    x: 7,
    y: 9,
    hpp: 100,
    location: "Swamp",
    lvl: 250,
    prof: "m",
    type: 1,
    wt: 100,
  },
  canDelete: false,
  ...overrides,
});

const member: GuildMember = {
  id: 1,
  userId: "user-1",
  name: "Member",
};

describe("ChatNpcMessage", () => {
  it("marks only reports preceding a kill in the same organization and world, even without a notification", () => {
    const npc = { ...makeChatMessage().npc!, world: "luvia" };
    const message = makeChatMessage({ npc });

    const view = (report: ChatMessageType) => (
      <ChatNpcMessage all={false} guildName="Guild" message={report} />
    );

    const { rerender } = render(view(message));

    const kill = {
      guildId: message.guildId,
      world: npc.world,
      npcId: npc.id,
      killedAtMs: Date.parse(message.timestamp) + 1000,
    };

    act(() => {
      useNotificationsStore
        .getState()
        .markNpcKilled({ ...kill, guildId: "other" });
      useNotificationsStore
        .getState()
        .markNpcKilled({ ...kill, world: "other" });
    });
    expect(screen.queryByText("Zbity")).not.toBeInTheDocument();
    act(() => useNotificationsStore.getState().markNpcKilled(kill));
    expect(screen.getByText("Zbity")).toBeVisible();
    rerender(view({ ...message, timestamp: "2026-01-01T10:01:00.000Z" }));
    expect(screen.queryByText("Zbity")).not.toBeInTheDocument();
  });

  it("copies the NPC location through the context menu", async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, "writeText");
    render(
      <ChatNpcMessage
        all={false}
        guildName="Guild"
        message={makeChatMessage()}
      />,
    );
    expect(
      screen.queryByRole("button", { name: "Kopiuj lokalizację" }),
    ).not.toBeInTheDocument();
    fireEvent.contextMenu(screen.getByText("Hydra"));
    await user.click(
      await screen.findByRole("menuitem", { name: "Kopiuj lokalizację" }),
    );
    expect(writeText).toHaveBeenCalledWith("Swamp (7, 9)");
  });

  it("hides the NPC rank of the clicked message through the context menu", async () => {
    const user = userEvent.setup();
    const harness = createGuildPreferencesTest();

    const settingsDocuments: SettingsDocuments = {
      domains: {
        chat: {
          effective: { hiddenNpcTypes: [] },
          layers: [],
          sources: {},
          schemaVersion: 1,
        },
      },
    };

    harness.queryClient.setQueryData(
      getCurrentSettingsDocumentsQueryKey(),
      settingsDocuments,
    );

    harness.request.mockImplementation(harness.respondWithSettings);
    renderUi(
      <ChatTranscriptPopups>
        <div>
          <ChatNpcMessage
            all={false}
            guildName="Guild"
            message={makeChatMessage({
              npc: { ...makeChatMessage().npc!, wt: 100, prof: "w", type: 3 },
            })}
          />
        </div>
      </ChatTranscriptPopups>,
      { wrapper: harness.wrapper },
    );

    fireEvent.contextMenu(screen.getByText("Hydra"));
    await user.click(
      await screen.findByRole("menuitem", {
        name: "Ukryj wiadomości: Tytan",
      }),
    );

    await waitFor(() =>
      expect(harness.request.mock.calls[0]?.[1]?.body).toBe(
        JSON.stringify({
          operations: [
            {
              domain: "chat",
              scope: { type: "USER", id: "user" },
              set: { hiddenNpcTypes: ["TITAN"] },
              unset: [],
              expectedUpdatedAt: null,
            },
          ],
          context: {},
        }),
      ),
    );
  });

  it("hides the counter when there is only one grouped message", () => {
    render(
      <ChatNpcMessage
        all={false}
        guildName="Guild"
        message={makeChatMessage()}
        member={member}
      />,
    );

    expect(screen.queryByText("x1")).not.toBeInTheDocument();
  });

  it("falls back to the character nick when member metadata is missing", () => {
    render(
      <ChatNpcMessage
        all={false}
        guildName="Guild"
        message={makeChatMessage()}
      />,
    );

    expect(screen.getByText("Hero:")).toBeInTheDocument();
  });

  it("shows the sender character tooltip", async () => {
    const user = userEvent.setup();
    render(
      <ChatNpcMessage
        all={false}
        guildName="Guild"
        message={makeChatMessage()}
        member={member}
      />,
    );

    await user.hover(screen.getByText("Member:"));
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Hero (100w)");
  });

  it("shows location and coordinates with one metadata flag", () => {
    render(
      <ChatNpcMessage
        all={false}
        appearance={{
          npcLayout: "inline",
          fontScalePercent: 100,
          messageGapPx: 4,
          showTimestamp: true,
          showGuildLabel: true,
          showNpcAvatar: true,
          showNpcLevel: true,
          showNpcLocationAndCoordinates: true,
        }}
        guildName="Guild"
        message={makeChatMessage()}
        member={member}
      />,
    );

    expect(screen.getByText("Swamp")).toBeInTheDocument();
    expect(screen.getByText("(7, 9)")).toBeInTheDocument();
  });
});
