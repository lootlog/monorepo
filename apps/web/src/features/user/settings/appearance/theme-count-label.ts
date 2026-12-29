export const themeCountLabel = (
  count: number | undefined,
  limit: number | undefined,
) =>
  count !== undefined && limit !== undefined && limit > 0
    ? `${count}/${limit}`
    : undefined;
