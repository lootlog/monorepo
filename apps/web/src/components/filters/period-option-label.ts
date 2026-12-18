import type { Period } from "@lootlog/schema/http-scalars";

export const getPeriodOptionLabel = (
  translate: (key: string) => string,
  period: Period,
  allLabel?: string,
) =>
  period === "all" && allLabel !== undefined
    ? allLabel
    : translate(`common.periodOptions.${period}`);
