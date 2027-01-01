import { expect, it } from "vitest";
import { checkStyleBudget } from "./style-budget";

const check = (css: string) =>
  checkStyleBudget([new TextEncoder().encode(css)]);

it("rejects selectors that make the game search entire subtrees on updates", () => {
  expect(() => check("body:has(> #overlay) { color: red }")).toThrow(/:has/);
  expect(() =>
    check(
      "@media (hover: hover) { .row:is(.active, :has(:focus)) { color: red } }",
    ),
  ).toThrow(/:has/);
});

it("distinguishes scoped preflight and input selection from broad utility selectors", () => {
  check(
    ":where(#overlay) *, :where(.portal) *, .input::selection { color: red }",
  );
  expect(() => check(":where(#overlay, .portal) * { color: red }")).toThrow(
    /ancestor/,
  );
  expect(() => check(".input ::selection { color: red }")).toThrow(/selection/);
});
