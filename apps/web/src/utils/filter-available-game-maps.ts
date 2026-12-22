export const filterAvailableGameMaps = <
  Map extends { id: number; name: string },
>(
  maps: Map[] | undefined,
  addedMapIds: ReadonlySet<number>,
  search: string,
): Map[] => {
  const normalizedSearch = search.trim().toLowerCase();

  return (maps ?? []).filter(
    (map) =>
      !addedMapIds.has(map.id) &&
      (map.name.toLowerCase().includes(normalizedSearch) ||
        map.id.toString().includes(normalizedSearch)),
  );
};
