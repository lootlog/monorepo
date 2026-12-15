import { createStoredPreference } from "./stored-preference";

const [useSetComparison, setSetComparison] = createStoredPreference(
  "lootlog.wiki.setComparison",
  ["on", "off"],
  "on",
);

export const useIsSetComparisonOn = () => useSetComparison() === "on";

export const setSetComparisonOn = (isOn: boolean) =>
  setSetComparison(isOn ? "on" : "off");
