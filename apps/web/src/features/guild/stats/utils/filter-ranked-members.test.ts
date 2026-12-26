import { expect, it } from "vitest";
import { filterRankedMembers } from "./filter-ranked-members";

it("keeps the original places of members separated by non-matching results", () => {
  const members = ["Kruk", "Łowca", "Sowa", "Łowczyni"].map((name) => ({
    member: { name },
  }));

  expect(
    filterRankedMembers(members, "lowc").map((entry) => entry.rank),
  ).toEqual([2, 4]);
});
