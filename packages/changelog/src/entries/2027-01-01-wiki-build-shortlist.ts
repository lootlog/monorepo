import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2027-01-01",
  type: "improvement",
  surfaces: ["wiki"],
  docs: "settings",
  title: "Szukaj buildu z przedmiotów, które masz pod ręką",
  summary:
    "W build finderze możesz ograniczyć wymiany do własnej listy sprzętu. Możesz też wskazać konkretne zamienniki dla wybranego slotu, a pozostałe zostawić bez ograniczeń.",
} satisfies ChangelogEntry;
