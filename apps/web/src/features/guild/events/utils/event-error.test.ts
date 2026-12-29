import { describe, expect, it } from "vitest";
import { ApiError } from "@lootlog/client/transport";
import { getEventErrorKey } from "./event-error";

const rejection = (data: { code: string; message: string }) =>
  new ApiError({
    data,
    message: data.message,
    method: "POST",
    status: 400,
    url: "https://example.test/guilds/1/events/2/maps/3/assign",
  });

describe("event rejection messages", () => {
  it("explains a rejection by its code whatever the API text says", () => {
    expect(
      getEventErrorKey(
        rejection({ code: "EVENT_MAP_FULL", message: "Reworded" }),
        "events.maps.assignError",
      ),
    ).toBe("events.maps.mapFull");
  });

  it("falls back for a code it does not know and for a failed request", () => {
    for (const cause of [
      rejection({ code: "INVALID_REQUEST", message: "Reason required" }),
      new TypeError("Failed to fetch"),
    ]) {
      expect(getEventErrorKey(cause, "events.maps.assignError")).toBe(
        "events.maps.assignError",
      );
    }
  });
});
