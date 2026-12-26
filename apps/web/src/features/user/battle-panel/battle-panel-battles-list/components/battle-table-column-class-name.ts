const columnClasses = new Map([
  ["select", "relative w-12 px-0!"],
  ["status", "w-32 px-1"],
  ["battleInfo", "w-36"],
  ["createdAt", "w-32"],
  ["actions", "w-14"],
]);

export const getBattleTableColumnClassName = (columnId: string) =>
  columnClasses.get(columnId) ?? "";
