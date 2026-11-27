import type { WrappedOnline, WrappedPvp } from "./wrapped.js";

const HEADLINE_FIGURE_LIMIT = 4;

const THOUSANDS = /\B(?=(\d{3})+(?!\d))/g;

export const formatWrappedCount = (value: number) =>
  String(Math.round(value)).replace(THOUSANDS, "\u00a0");

export interface WrappedHeadlineSource {
  readonly loots: { readonly total: number; readonly legends: number };
  readonly kills: { readonly total: number };
  readonly pvp: Pick<WrappedPvp, "wins" | "losses"> | null;
  readonly online: Pick<WrappedOnline, "minutes"> | null;
}

export interface WrappedHeadlineFigure {
  readonly label: string;
  readonly value: string;
}

export const wrappedHeadlineFigures = (
  source: WrappedHeadlineSource,
): ReadonlyArray<WrappedHeadlineFigure> =>
  [
    { label: "Łupy", value: formatWrappedCount(source.loots.total) },
    { label: "Legendy", value: formatWrappedCount(source.loots.legends) },
    ...(source.pvp
      ? [
          {
            label: "PvP",
            value: `${formatWrappedCount(source.pvp.wins)}:${formatWrappedCount(source.pvp.losses)}`,
          },
        ]
      : []),
    ...(source.online
      ? [
          {
            label: "Godziny",
            value: formatWrappedCount(Math.round(source.online.minutes / 60)),
          },
        ]
      : []),
    { label: "Zabicia", value: formatWrappedCount(source.kills.total) },
  ].slice(0, HEADLINE_FIGURE_LIMIT);
