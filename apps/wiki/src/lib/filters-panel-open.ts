import { createStoredPreference } from "./stored-preference";

const [useFiltersPanel, setFiltersPanel] = createStoredPreference(
  "lootlog.wiki.filtersPanel",
  ["open", "closed"],
  "open",
);

export const useIsFiltersPanelOpen = () => useFiltersPanel() === "open";

export const setFiltersPanelOpen = (isOpen: boolean) =>
  setFiltersPanel(isOpen ? "open" : "closed");
