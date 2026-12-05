import { describe, expect, it, vi } from "vitest";
import { testItemGameCode } from "./test-item-game-code";
import { EMPTY_TEST_ITEM_DRAFT } from "./test-items";

const runInNewInterface = (code: string) => {
  const parseJSON = vi.fn();
  const Engine = { communication: { parseJSON }, hero: { d: { id: 77 } } };

  // oxlint-disable-next-line no-new-func -- runs the snippet the tester pastes into the game console
  new Function("window", "Engine", code)({ Engine }, Engine);

  return parseJSON.mock.calls.map(([packet]) => packet);
};

describe("in-game test item code", () => {
  it("replaces the chosen bag slot with the hero's created item", () => {
    const packets = runInNewInterface(
      testItemGameCode({ ...EMPTY_TEST_ITEM_DRAFT, name: "Miecz" }, 9),
    );

    expect(packets[0]).toEqual({ item: { 9: { del: 1 } } });
    expect(packets[1]?.item[9]).toMatchObject({
      name: "Miecz",
      own: 77,
      loc: "g",
      x: 2,
      y: 1,
      cl: 1,
      icon: "mie/placeholder.gif",
      stat: expect.stringContaining("dmg=1119,1368"),
    });
  });
});
