// @vitest-environment happy-dom

import { initializeTestTranslations } from "@/lib/testing/i18n";
import type { BingoBoardDetailResponseDtoTilesItem } from "@lootlog/client/main";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { BingoBoardGrid } from "./bingo-board-grid";

await initializeTestTranslations();

afterEach(cleanup);

const tile: BingoBoardDetailResponseDtoTilesItem = {
  id: "t5",
  boardId: "winter",
  row: 1,
  col: 2,
  title: "Snow",
  description: "Collect snow",
  conditionKind: "MANUAL",
  condition: { kind: "MANUAL", targetCount: 3 },
  points: null,
  lockedAt: null,
  lockedByMemberId: null,
  lockedByMember: null,
  completedByCount: 0,
  viewerProgress: null,
};

const board = {
  mode: "RACE",
  size: 3,
  tiles: [tile, { ...tile, id: "t0", title: "Ice", row: 0, col: 0 }],
  pointsPerTile: 10,
  selectedMemberId: 1,
  progressByTileId: new Map(),
} as const;

it("lets a viewer inspect a task without offering manual correction", async () => {
  render(<BingoBoardGrid {...board} />);
  fireEvent.click(screen.getByRole("button", { name: /Snow/ }));
  const preview = within(await screen.findByRole("dialog"));
  expect(preview.getByText(tile.description ?? "")).toBeTruthy();
  expect(
    preview.queryByRole("button", { name: "bingo.actions.manualOverride" }),
  ).toBeNull();
});

it("only starts a correction on explicit request and preserves the selected coordinates in list view", async () => {
  const correct = vi.fn();
  render(<BingoBoardGrid {...board} list onSelectCell={correct} />);
  fireEvent.click(screen.getByRole("button", { name: /Snow/ }));
  const preview = within(await screen.findByRole("dialog"));
  expect(correct).not.toHaveBeenCalled();
  fireEvent.click(
    preview.getByRole("button", { name: "bingo.actions.manualOverride" }),
  );
  expect(correct).toHaveBeenCalledWith(1, 2, tile);
});
