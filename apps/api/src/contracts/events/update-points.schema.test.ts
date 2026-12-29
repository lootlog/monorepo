import { describe, expect, it } from "bun:test";
import {
  UpdateKillPointRequest,
  UpdateRankingPointsRequest,
} from "./schemas.js";
import { Schema } from "effect";

describe("Point adjustment validation", () => {
  for (const [name, schema] of Object.entries({
    UpdateRankingPointsRequest,
    UpdateKillPointRequest,
  })) {
    it(`${name} preserves signed fractions and rejects infinite adjustments`, () => {
      const decode = Schema.decodeSync(schema);

      for (const pointsDelta of [1.234, -0.25])
        expect(decode({ pointsDelta }).pointsDelta).toBe(pointsDelta);
      expect(() => decode({ pointsDelta: Number.POSITIVE_INFINITY })).toThrow();
    });
  }
});
