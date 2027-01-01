import { CHAT_COMMAND_PREFIXES } from "@/features/chat/chat-command-prefix";
import { getChatSubmitAction } from "@/features/chat/chat-submit.helpers";

export type CommandMode = "message" | "notification" | "party";

const MODE_PREFIXES = {
  message: "",
  ...CHAT_COMMAND_PREFIXES,
} satisfies Record<CommandMode, string>;

export const getCommandMode = (messageValue: string): CommandMode => {
  const { kind } = getChatSubmitAction({ canClearChat: false, messageValue });

  return kind === "clear" || kind === "mute" ? "message" : kind;
};

export const toggleCommandMode = (messageValue: string, mode: CommandMode) => {
  const currentMode = getCommandMode(messageValue);

  const body =
    currentMode === "party"
      ? messageValue.slice("/grp".length).trimStart()
      : messageValue.slice(MODE_PREFIXES[currentMode].length);

  const nextMode = currentMode === mode ? "message" : mode;

  return `${MODE_PREFIXES[nextMode]}${body}`;
};
