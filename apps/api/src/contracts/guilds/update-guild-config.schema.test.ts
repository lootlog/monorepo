import { describe, expect, it } from "bun:test";
import { ErrorKey } from "#src/guilds/error-key";
import { UpdateGuildConfigRequest } from "./schemas.js";
import { Result, Schema } from "effect";

describe("UpdateGuildConfigRequest", () => {
  it("returns a translation key instead of localized backend copy", () => {
    const result = Schema.decodeResult(UpdateGuildConfigRequest)({
      reservationTimeGranularityMinutes: 7,
    });

    expect(Result.isFailure(result)).toBe(true);

    if (Result.isSuccess(result)) return;
    expect(String(result.failure)).toContain(
      ErrorKey.GUILDS_RESERVATION_TIME_GRANULARITY_INVALID,
    );
  });
});
