import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { Effect } from "effect";
import {
  checkpoint,
  startOnlineRepositoryHarness,
  type OnlineRepositoryHarness,
} from "./online-repository.integration.fixtures.js";
import { OnlineRepository } from "./online-repository.js";

describe("wrapped online summary of one user", () => {
  let harness: OnlineRepositoryHarness;

  beforeAll(async () => {
    harness = await startOnlineRepositoryHarness();
  }, 60_000);

  afterAll(async () => {
    await harness?.stop();
  });

  it("counts overlapping worlds once, joins sessions across Warsaw midnight, clips to the range and leaves the test world out", async () => {
    await harness.runAt(
      "2027-01-02T12:00:00Z",
      Effect.gen(function* () {
        const repo = yield* OnlineRepository;

        yield* repo.ingest({
          ...checkpoint(
            "wrapped",
            "evening",
            "2026-10-24T21:30:00Z",
            "2026-10-24T23:00:00Z",
          ),
          world: "luvia",
        });
        yield* repo.ingest({
          ...checkpoint(
            "wrapped",
            "second-window",
            "2026-10-24T22:30:00Z",
            "2026-10-25T02:53:00Z",
          ),
          world: "classic",
        });
        yield* repo.ingest({
          ...checkpoint(
            "wrapped",
            "year-end",
            "2026-12-31T22:00:00Z",
            "2027-01-01T00:00:00Z",
          ),
          world: "luvia",
        });
        yield* repo.ingest({
          ...checkpoint(
            "someone-else",
            "other",
            "2026-10-26T10:00:00Z",
            "2026-10-26T12:00:00Z",
          ),
          world: "luvia",
        });

        yield* repo.ingest({
          ...checkpoint(
            "wrapped",
            "test-world",
            "2026-11-10T10:00:00Z",
            "2026-11-10T12:00:00Z",
          ),
          world: "experimental",
        });

        const summary = yield* repo.wrapped({
          userId: "wrapped",
          start: "2025-12-31T23:00:00.000Z",
          end: "2026-12-31T23:00:00.000Z",
        });

        expect(summary).toMatchObject({
          trackedSince: "2026-10-24T21:30:00.000Z",
          minutes: 383,
          activeDays: 3,
          longestDayStreak: 2,
          longestSessionMinutes: 323,
          latestLogout: "03:53",
          worlds: [
            { world: "classic", minutes: 263 },
            { world: "luvia", minutes: 150 },
          ],
        });
        expect(summary.minutesByWeekday).toEqual([0, 0, 0, 60, 0, 30, 293]);
        expect(summary.minutesByHour).toEqual([
          60, 60, 120, 53, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
          0, 90,
        ]);
      }),
    );
  });
});
