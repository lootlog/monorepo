import { expect, it } from "vitest";
import { createTooltipHandle } from "./tooltip-handle";

it("releases a hidden tooltip's removed row without losing a replacement row", async () => {
  const handle = createTooltipHandle<string>();
  handle.control({ disabled: false, onOpenChange: undefined });
  const first = document.createElement("button");
  const second = document.createElement("button");
  document.body.append(first, second);

  const detachFirst = handle.anchorTo(first);
  handle.show(first, "first", "trigger-hover", new Event("mouseenter"));
  handle.hide(first, "trigger-hover", new Event("mouseleave"));
  detachFirst?.();
  first.remove();

  const detachSecond = handle.anchorTo(second);
  handle.show(second, "second", "trigger-focus", new Event("focus"));
  await new Promise<void>((resolve) => queueMicrotask(resolve));
  expect(handle.getState()).toMatchObject({
    open: true,
    trigger: second,
    payload: "second",
  });

  handle.hide(second, "trigger-focus", new Event("blur"));
  detachSecond?.();
  second.remove();
  await new Promise<void>((resolve) => queueMicrotask(resolve));
  expect(handle.getState().trigger).toBeNull();
  expect(handle.getState().payload).toBeUndefined();
});
