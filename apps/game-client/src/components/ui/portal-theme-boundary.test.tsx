import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "./context-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./select";
import { Tooltip, TooltipContent, TooltipTrigger } from "./tooltip";

const renderInsideLootlogRoot = (element: ReactElement) => {
  const lootlogRoot = document.createElement("div");
  lootlogRoot.id = "lootlog-root";
  document.body.append(lootlogRoot);

  return render(element, { container: lootlogRoot });
};

describe("overlay theme boundary", () => {
  afterEach(() => {
    document.getElementById("lootlog-root")?.remove();
  });

  it("opens a themed tooltip from a single composed button", () => {
    const { container } = renderInsideLootlogRoot(
      <Tooltip>
        <TooltipTrigger asChild>
          <button type="button">Target</button>
        </TooltipTrigger>
        <TooltipContent>Tooltip</TooltipContent>
      </Tooltip>,
    );

    fireEvent.mouseEnter(screen.getByRole("button"));
    expect(container).toContainElement(screen.getByRole("tooltip"));
  });

  it("keeps a context menu open when item selection is prevented", () => {
    const onSelect = vi.fn<() => void>();

    const { container } = renderInsideLootlogRoot(
      <ContextMenu>
        <ContextMenuTrigger>Context menu trigger</ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuItem
            onSelect={(event) => {
              event.preventDefault();
              onSelect();
            }}
          >
            Nested action
          </ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>,
    );

    fireEvent.contextMenu(screen.getByText("Context menu trigger"), {
      clientX: 10,
      clientY: 10,
    });
    fireEvent.click(screen.getByText("Nested action"));

    expect(onSelect).toHaveBeenCalledOnce();
    expect(container).toContainElement(screen.getByRole("menu"));
  });

  it("keeps select content inside the Lootlog theme boundary", () => {
    const { container } = renderInsideLootlogRoot(
      <Select open value="one">
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="one">One</SelectItem>
        </SelectContent>
      </Select>,
    );

    expect(container).toContainElement(screen.getByRole("listbox"));
    expect(screen.getByRole("combobox")).toHaveTextContent("One");
  });
});
