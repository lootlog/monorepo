import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { act } from "react";
import { expect, it } from "vitest";
import { useChatStore } from "@/store/chat.store";
import { MessageType } from "@/api/chat.api";
import { Capability } from "@lootlog/schema/permissions";
import { chatInputFixture, render } from "./chat-input.fixtures";
import { ChatComposeArea } from "./chat-compose-area";
import { ChatWindowActions } from "./chat-window-actions";

it("keeps keyboard focus in the game while chat loads on entry", async () => {
  render(<ChatComposeArea guildId="" ownGathering={null} />);

  await act(() => new Promise<number>(requestAnimationFrame));

  expect(screen.getByRole("textbox")).not.toHaveFocus();
});

it("hides the compose field from the window header until the player replies", async () => {
  const user = userEvent.setup();

  render(
    <>
      <ChatWindowActions />
      <ChatComposeArea guildId="guild-1" ownGathering={null} />
    </>,
  );

  await user.click(screen.getByRole("button", { name: "Ukryj pole pisania" }));

  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Pokaż pole pisania" }),
  ).toHaveAttribute("aria-pressed", "false");

  act(() =>
    useChatStore.getState().setReplyDraft({
      guildId: "guild-1",
      messageId: "message-1",
      senderNick: "Raider",
      message: "hydra",
      type: MessageType.NORMAL,
    }),
  );

  await waitFor(() => expect(screen.getByRole("textbox")).toHaveFocus());
});

it("offers no compose field to a member who can only read the chat", () => {
  chatInputFixture.guildPermissions = [Capability.LOOTLOG_CHAT_READ];

  render(<ChatComposeArea guildId="guild-1" ownGathering={null} />);

  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
});
