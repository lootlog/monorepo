import { onTestFinished } from "vitest";

type FakeChatMessage = { id: string; channel: string; text: string };

export const installFakeGameChat = () => {
  const messages = new Map<string, HTMLSpanElement>();

  const chatController = {
    addMessage: ({ id, channel, text }: FakeChatMessage) => {
      const rendered = document.createElement("span");
      rendered.innerHTML = text;
      messages.set(`${channel}:${id}`, rendered);
    },
    checkMessageExist: (id: string, channel: string) =>
      messages.has(`${channel}:${id}`),
  };

  Object.assign(window, { getEngine: () => ({ chatController }) });
  onTestFinished(() => {
    Reflect.deleteProperty(window, "getEngine");
  });

  return { messages };
};
