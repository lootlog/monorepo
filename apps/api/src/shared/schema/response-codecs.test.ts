import { IsoDateTime } from "@lootlog/schema/primitives";
import { describe, expect, it } from "bun:test";
import { Schema } from "effect";
import {
  flexibleIsoDatetimeCodec,
  jsonValueSchema,
} from "./response-codecs.js";

describe("response codecs", () => {
  it("round-trips dates through the existing ISO representation", () => {
    const wire = "2026-09-03T00:00:00.000Z";
    const decoded = Schema.decodeSync(IsoDateTime)(wire);
    expect(decoded).toEqual(new Date(wire));
    expect(Schema.encodeSync(IsoDateTime)(decoded)).toBe(wire);
  });

  it("accepts the transitional Date-or-ISO domain representation", () => {
    const wire = "2026-09-03T00:00:00.000Z";
    expect(Schema.encodeSync(flexibleIsoDatetimeCodec)(new Date(wire))).toBe(
      wire,
    );
    expect(Schema.encodeSync(flexibleIsoDatetimeCodec)(wire)).toBe(wire);
  });

  it("rejects strings that are not datetimes instead of passing them through", () => {
    expect(() =>
      Schema.encodeSync(flexibleIsoDatetimeCodec)("not a date"),
    ).toThrow();
    expect(() =>
      Schema.encodeSync(flexibleIsoDatetimeCodec)(new Date(Number.NaN)),
    ).toThrow();
  });

  it("rejects non-finite numbers inside nested response metadata", () => {
    const encode = Schema.encodeSync(jsonValueSchema);
    const metadata = { nested: [true, null, 1] };

    expect(encode(Schema.decodeSync(jsonValueSchema)(metadata))).toEqual(
      metadata,
    );
    expect(() => encode({ nested: [true, null, Number.NaN] })).toThrow();
  });
});
