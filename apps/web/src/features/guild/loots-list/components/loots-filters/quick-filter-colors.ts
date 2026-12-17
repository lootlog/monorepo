export const QUICK_FILTER_COLORS = {
  default: "",
  rose: "[--primary:var(--color-rose-400)]",
  orange: "[--primary:var(--color-orange-400)]",
  yellow: "[--primary:var(--color-yellow-300)]",
  green: "[--primary:var(--color-green-400)]",
  cyan: "[--primary:var(--color-cyan-300)]",
  blue: "[--primary:var(--color-blue-300)]",
  violet: "[--primary:var(--color-violet-400)]",
  pink: "[--primary:var(--color-pink-300)]",
};

export type QuickFilterColor = keyof typeof QUICK_FILTER_COLORS;

export const isQuickFilterColor = (value: unknown): value is QuickFilterColor =>
  typeof value === "string" &&
  Object.prototype.hasOwnProperty.call(QUICK_FILTER_COLORS, value);
