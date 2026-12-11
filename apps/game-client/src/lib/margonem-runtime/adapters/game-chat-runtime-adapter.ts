const SYSTEM_CHANNEL = "SYSTEM";

type RuntimeSystemChatMessage = {
  id: string;
  ts: number;
  channel: typeof SYSTEM_CHANNEL;
  expiredMessage: false;
  authorBusinessCard: null;
  receiverBusinessCard: null;
  text: string;
};

type RuntimeChatController = {
  addMessage?: (message: RuntimeSystemChatMessage) => void;
  checkMessageExist?: (id: string, channel: string) => boolean;
};

type GameChatRuntimeWindow = Window & {
  getEngine?: () => { chatController?: RuntimeChatController } | undefined;
};

const getRuntimeWindow = (): GameChatRuntimeWindow => window;

const INERT_CHARACTERS = new Map([
  ["&", "＆"],
  ["<", "‹"],
  [">", "›"],
  ["[", "［"],
  ["]", "］"],
  ['"', "”"],
  ["'", "’"],
]);

const toInertSystemChatText = (text: string): string =>
  text
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[&<>[\]"']/g, (char) => INERT_CHARACTERS.get(char) ?? char);

export const appendRuntimeSystemChatMessage = (
  id: string,
  text: string,
): void => {
  try {
    const chatController = getRuntimeWindow().getEngine?.()?.chatController;

    if (
      !chatController?.addMessage ||
      chatController.checkMessageExist?.(id, SYSTEM_CHANNEL)
    )
      return;

    chatController.addMessage({
      id,
      ts: Math.floor(Date.now() / 1000),
      channel: SYSTEM_CHANNEL,
      expiredMessage: false,
      authorBusinessCard: null,
      receiverBusinessCard: null,
      text: toInertSystemChatText(text),
    });
  } catch (error) {
    console.warn("[Lootlog] Failed to add a game chat message:", error);
  }
};
