import { expect, test } from "vitest";
import { diagnoseImpacts, type BuildImpact } from "./build-impact";

test("prioritises supported gains over a larger noisy swing and flags a step that costs wins", () => {
  const changes: BuildImpact[] = [
    {
      part: "equipment",
      before: 0.3,
      after: 0.4,
      gained: 39,
      lost: 29,
      withinNoise: false,
    },
    {
      part: "skills",
      before: 0.4,
      after: 0.49,
      gained: 9,
      lost: 0,
      withinNoise: false,
    },
    {
      part: "strategy",
      before: 0.49,
      after: 0.41,
      gained: 0,
      lost: 8,
      withinNoise: false,
    },
  ];

  const diagnosis = diagnoseImpacts(changes);

  expect(diagnosis.gain?.part).toBe("skills");
  expect(diagnosis.risk?.part).toBe("strategy");
});
