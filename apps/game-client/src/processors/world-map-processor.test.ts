// @vitest-environment happy-dom
import type { WorldMapObservation } from "@lootlog/client/main";
import { afterEach, expect, it, vi } from "vitest";

import { setTestRuntimeGame } from "@/test/test-runtime-window";
import { decodeGameEvent } from "@/lib/margonem-runtime/decode-game-event";
import { WorldMapProcessor, useObservedWorldMap } from "./world-map-processor";

const reportWorldMap = vi
  .fn<(value: WorldMapObservation) => Promise<void>>()
  .mockResolvedValue(undefined);

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
  reportWorldMap.mockResolvedValue(undefined);
  vi.unstubAllGlobals();
  localStorage.clear();
});

it("reports each floor once, merges later coordinates and ignores reordered points, player data and incomplete packets", async () => {
  vi.useFakeTimers();
  const processor = new WorldMapProcessor(reportWorldMap);

  const enter = (id: number) => {
    const name = "Grota " + id;
    setTestRuntimeGame({ map: { id, name, visibility: 20 } });
    processor.handle(
      decodeGameEvent({
        town: { id, name, x: 64, y: 64, file: "maps/" + id + ".jpg" },
        gw2: [3344, 10, 12, 34, 4, 3312, 1, 2, 3, 4, 3344, 44, 55, 66, 7],
      }),
    );
  };

  const locate = (pos: number[][]) =>
    processor.handle(
      decodeGameEvent({
        handheld_minimap: {
          hero_localizations: [
            { name: "Młody Smok", lvl: 50, kind: "Normal", wtype: 80, pos },
          ],
        },
      }),
    );

  const points = [
    [1, 2],
    [5, 4],
    [12, 3],
    [16, 5],
    [1, 8],
  ];

  enter(3325);
  locate(points);
  await vi.advanceTimersByTimeAsync(350);
  await vi.waitFor(() => expect(reportWorldMap).toHaveBeenCalledTimes(1));
  expect(reportWorldMap).toHaveBeenCalledWith({
    mapId: 3325,
    name: "Grota 3325",
    width: 64,
    height: 64,
    file: "maps/3325.jpg",
    gateways: [
      { id: 3312, x: 1, y: 2 },
      { id: 3344, x: 10, y: 12 },
      { id: 3344, x: 44, y: 55 },
    ],
    spawns: [
      {
        name: "Młody Smok",
        lvl: 50,
        kind: "HERO",
        pos: [
          [1, 2],
          [12, 3],
          [5, 4],
          [16, 5],
          [1, 8],
        ],
      },
    ],
  });
  enter(3327);
  locate(points.slice(0, 3));
  await vi.advanceTimersByTimeAsync(350);
  await vi.waitFor(() => expect(reportWorldMap).toHaveBeenCalledTimes(2));
  expect(useObservedWorldMap.getState().map?.spawns[0]?.pos).toHaveLength(3);
  enter(3325);
  await vi.advanceTimersByTimeAsync(350);
  locate(points.toReversed());
  await vi.advanceTimersByTimeAsync(350);
  expect(reportWorldMap).toHaveBeenCalledTimes(2);
  locate([[3, 5]]);
  await vi.advanceTimersByTimeAsync(350);
  await vi.waitFor(() => expect(reportWorldMap).toHaveBeenCalledTimes(3));
  locate([[100, 4]]);
  locate([[8, -1]]);
  setTestRuntimeGame({ map: { id: 3456, name: "Other", visibility: 30 } });
  locate([[1, 2]]);
  await vi.advanceTimersByTimeAsync(350);
  expect(reportWorldMap).toHaveBeenCalledTimes(3);
  processor.reset();
});

it("retries an unacknowledged map but abandons retries after leaving", async () => {
  vi.useFakeTimers();
  vi.stubGlobal("crypto", {});
  reportWorldMap.mockRejectedValue(new Error("offline"));
  const processor = new WorldMapProcessor(reportWorldMap);
  setTestRuntimeGame();
  processor.handle(
    decodeGameEvent({
      town: { id: 42, name: "Ithan", x: 64, y: 64, file: "maps/ithan.jpg" },
      gw2: [44, 1, 2, 3, 4],
    }),
  );
  await vi.advanceTimersByTimeAsync(350);
  await vi.waitFor(() => expect(reportWorldMap).toHaveBeenCalledTimes(1));
  await vi.advanceTimersByTimeAsync(2000);
  await vi.waitFor(() => expect(reportWorldMap).toHaveBeenCalledTimes(2));
  processor.reset();
  await vi.advanceTimersByTimeAsync(4000);
  expect(reportWorldMap).toHaveBeenCalledTimes(2);
});

it("coalesces repeated map reports while an upload is still pending and submits the latest changed exits", async () => {
  vi.useFakeTimers();
  vi.stubGlobal("crypto", {});
  const pending = Promise.withResolvers<void>();
  reportWorldMap.mockReturnValueOnce(pending.promise);
  const processor = new WorldMapProcessor(reportWorldMap);
  setTestRuntimeGame({ map: { id: 99, name: "Grota", visibility: 10 } });

  const entry = (exit: number) =>
    processor.handle(
      decodeGameEvent({
        town: { id: 99, name: "Grota", x: 64, y: 64, file: "maps/99.jpg" },
        gw2: [exit, 1, 2, 3, 4],
      }),
    );

  entry(100);
  await vi.advanceTimersByTimeAsync(350);
  entry(100);
  await vi.advanceTimersByTimeAsync(350);
  expect(reportWorldMap).toHaveBeenCalledTimes(1);
  entry(101);
  await vi.advanceTimersByTimeAsync(350);
  pending.resolve();
  await vi.waitFor(() => expect(reportWorldMap).toHaveBeenCalledTimes(2));
  expect(reportWorldMap.mock.calls[1]?.[0].gateways).toEqual([
    { id: 101, x: 1, y: 2 },
  ]);
  processor.reset();
});
