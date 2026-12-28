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
    previousRanks: { TOTAL: id + 1, TITAN: 4 - id },
    totalParticipations: 100 - id,
    participationsByType: id === 0 ? {} : { TITAN: id === 2 ? 9 : 5 },
  }));

  const ranked = rankMembers(entries, "lowc", { field: "TITAN", asc: true });
  expect(
    ranked.map(({ member, rank, movement }) => [member.name, rank, movement]),
  ).toEqual([
    ["Łowca", 4, undefined],
    ["Łowczyni", 3, -2],
  ]);
});

it("distinguishes a first category entry from missing history and overall movement", () => {
  const history: (Record<string, number> | undefined)[] = [
    { TOTAL: 4 },
    { TOTAL: 2, TITAN: 3 },
    undefined,
  ];

  const members = history.map((previousRanks, id) => ({
    member: { id, name: String(id), userId: String(id), avatar: null },
    totalParticipations: 100 - id,
    participationsByType: { TITAN: 10 - id },
    ...(previousRanks && { previousRanks }),
  }));

  const movements = (field: "total" | "TITAN") =>
    rankMembers(members, "", { field, asc: false }).map(
      (entry) => entry.movement,
    );

  expect(movements("total")).toEqual([3, 0, undefined]);
  expect(movements("TITAN")).toEqual(["new", 1, undefined]);
});
