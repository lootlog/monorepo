import {
  createChatInputHistory,
  recordChatInputHistory,
  stepChatInputHistory,
} from "@/features/chat/chat-input-history";
import { expect, it } from "vitest";

it("undoes a deletion made right after typing back to the typed text", () => {
  const history = createChatInputHistory("");

  recordChatInputHistory(history, { text: "h", caret: 1 }, 0);
  recordChatInputHistory(history, { text: "hello", caret: 5 }, 200);
  recordChatInputHistory(history, { text: "", caret: 0 }, 400);

  expect(stepChatInputHistory(history, -1)).toEqual({
    text: "hello",
    caret: 5,
  });
  expect(stepChatInputHistory(history, -1)).toEqual({ text: "", caret: 0 });
});
