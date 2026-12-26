import { expect, it } from "vitest";
import { filterRankedMembers, rankMembers } from "./filter-ranked-members";

it("keeps the original places of members separated by non-matching results", () => {
  const members = ["Kruk", "Łowca", "Sowa", "Łowczyni"].map((name) => ({
    member: { name },
  }));

  expect(
    filterRankedMembers(members, "lowc").map((entry) => entry.rank),
  ).toEqual([2, 4]);
});

it("keeps category places when searching and reversing a ranking with ties and missing kills", () => {
  const entries = ["Łowca", "Sowa", "Kruk", "Łowczyni"].map((name, id) => ({
    member: { id, name, userId: String(id), avatar: null },
    totalParticipations: 100 - id,
    participationsByType: id === 0 ? {} : { TITAN: id === 2 ? 9 : 5 },
  }));

  const ranked = rankMembers(entries, "lowc", { field: "TITAN", asc: true });
  expect(ranked.map(({ member, rank }) => [member.name, rank])).toEqual([
    ["Łowca", 4],
    ["Łowczyni", 3],
  ]);
});
