export const toNonNegativeInteger = (value: number, fallback = 0) =>
  Number.isFinite(value) ? Math.max(0, Math.round(value)) : fallback;
