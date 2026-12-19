import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-19",
  type: "fix",
  surfaces: ["web"],
  title: "Licznik nieobecności na mapach eventowych",
  summary:
    "Po wyjściu ostatniego aktywnego gracza z mapy licznik znów pokazuje czas przerwy bez konieczności ponownego przechodzenia przez mapę.",
  docs: "events",
} satisfies ChangelogEntry;
