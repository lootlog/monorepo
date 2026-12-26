import { normalizeSearchText } from "@lootlog/domain/text-fold";

export function filterRankedMembers<T extends { member: { name: string } }>(
  entries: readonly T[],
  search: string,
) {
  const needle = normalizeSearchText(search);

  return entries.flatMap((entry, index) =>
    !needle || normalizeSearchText(entry.member.name).includes(needle)
      ? [{ ...entry, rank: index + 1 }]
      : [],
  );
}
