// @vitest-environment happy-dom

import { cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ScrollArea } from "./scroll-area";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "scrollHeight", "get").mockReturnValue(1000);
  vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(1000);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(100);
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(100);
});

it("keeps vertical scrolling when horizontal scrolling is turned off", async () => {
  const { container, rerender } = render(<ScrollArea>Content</ScrollArea>);

  const scrollbar = (axis: string) =>
    container.querySelector(
      `[data-slot="scroll-area-scrollbar"][data-orientation="${axis}"]`,
    );

  await waitFor(() => expect(scrollbar("horizontal")).not.toBeNull());

  rerender(<ScrollArea orientation="vertical">Content</ScrollArea>);

  await waitFor(() => {
    expect(scrollbar("vertical")).not.toBeNull();
    expect(scrollbar("horizontal")).toBeNull();
  });
});
