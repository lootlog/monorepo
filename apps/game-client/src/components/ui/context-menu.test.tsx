import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

const getMenuPosition = () => {
  const positioner = screen.getByRole("menu").parentElement;

  if (!positioner) throw new Error("Missing menu positioner");

  return new DOMMatrix(positioner.style.transform);
};

it("moves the open menu to a second right-click", ({ onTestFinished }) => {
  onTestFinished(() => {
    vi.restoreAllMocks();
  });
  vi.spyOn(document.documentElement, "clientWidth", "get").mockReturnValue(
    1000,
  );
  vi.spyOn(document.documentElement, "clientHeight", "get").mockReturnValue(
    800,
  );

  render(
    <ContextMenu>
      <ContextMenuTrigger>
        <span>Target</span>
      </ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem>Reply</ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>,
  );

  const target = screen.getByText("Target");

  fireEvent.contextMenu(target, { clientX: 100, clientY: 100 });

  const firstPosition = getMenuPosition();

  fireEvent.contextMenu(target, { clientX: 300, clientY: 240 });

  const nextPosition = getMenuPosition();
  expect(nextPosition.e - firstPosition.e).toBe(200);
  expect(nextPosition.f - firstPosition.f).toBe(140);
});
