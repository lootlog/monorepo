import { describe, expect, it } from "vitest";
import {
  DEFAULT_FIGHT_CONDITIONS,
  validateFightConditions,
} from "./fight-conditions";

describe("fight conditions link", () => {
  it("restores the conditions a shared link carries", () => {
    expect(
      validateFightConditions({
        runs: 2500,
        starter: "opponent",
        levelAdvantage: false,
        withoutBlessings: true,
      }),
    ).toStrictEqual({
      runs: 2500,
      starter: "opponent",
      levelAdvantage: false,
      withoutBlessings: true,
    });
  });

  it("falls back to the defaults for values the simulator does not offer", () => {
    expect(
      validateFightConditions({
        runs: 7,
        starter: "nobody",
        levelAdvantage: "maybe",
      }),
    ).toStrictEqual(DEFAULT_FIGHT_CONDITIONS);
  });
});
