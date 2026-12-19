import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useDebouncedQuery } from "./use-debounced-query";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const renderSearch = (initial: string) => {
  const onCommit = vi.fn<(query: string) => void>();

  const view = renderHook(
    ({ committed }) => useDebouncedQuery(committed, onCommit, 300),
    { initialProps: { committed: initial } },
  );

  return { ...view, onCommit };
};

it("keeps a typed trailing space after its own trimmed commit lands", () => {
  const { result, rerender, onCommit } = renderSearch("");

  act(() => result.current[1]("kolos "));
  act(() => vi.advanceTimersByTime(300));

  expect(onCommit).toHaveBeenCalledExactlyOnceWith("kolos");

  rerender({ committed: "kolos" });

  expect(result.current[0]).toBe("kolos ");
});

it("replaces the draft and cancels its commit when the query is reset elsewhere", () => {
  const { result, rerender, onCommit } = renderSearch("tytan");

  act(() => result.current[1]("tytan dz"));
  rerender({ committed: "" });

  expect(result.current[0]).toBe("");

  act(() => vi.advanceTimersByTime(300));

  expect(onCommit).not.toHaveBeenCalled();
});
