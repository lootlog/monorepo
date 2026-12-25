// @vitest-environment happy-dom
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from "vitest";
import { createAirTagTest } from "./air-tag-test";
import { airTagReceiveController } from "./air-tag-receive-controller";

const fixedNow = new Date("2026-12-01T12:00:00.000Z");

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(fixedNow);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("AirTagRuntime", () => {
  it("subscribes to the current map without republishing session presence", async () => {
    const test = createAirTagTest();
    onTestFinished(() => test.runtime.shutdown());
    test.runtime.configure({ connected: true, joined: true });
    expect(test.wire.frames).toEqual([
      expect.objectContaining({
        type: "air-tag.subscription",
        data: expect.objectContaining({ enabled: true, expectedMapId: 12 }),
      }),
    ]);
    await test.acknowledge(["guild-1"]);
    expect(
      airTagReceiveController.getRenderableTargets(fixedNow.getTime(), 10000),
    ).toEqual([expect.objectContaining({ targetId: "guild-1" })]);
  });
  it("subscribes using raw map-change data before the normalized map updates", async () => {
    const test = createAirTagTest();
    onTestFinished(() => test.runtime.shutdown());
    test.runtime.configure({ connected: true, joined: true });
    await test.acknowledge();
    test.wire.frames.length = 0;
    test.runtime.handleMapChange(13);
    expect(test.wire.frames).toEqual([
      expect.objectContaining({
        type: "air-tag.subscription",
        data: expect.objectContaining({ enabled: true, expectedMapId: 13 }),
      }),
    ]);
    expect(
      airTagReceiveController.getRenderableTargets(fixedNow.getTime(), 10000),
    ).toEqual([]);
    await test.acknowledge(["guild-1"]);
    expect(
      airTagReceiveController.getRenderableTargets(fixedNow.getTime(), 10000),
    ).toHaveLength(1);
  });
});
