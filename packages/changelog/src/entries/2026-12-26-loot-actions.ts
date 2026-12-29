import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-26",
  type: "improvement",
  surfaces: ["web"],
  title: "Te same gesty dla postaci i przedmiotów",
  summary:
    "Na liście łupów lewy przycisk myszy otwiera podgląd, a prawy pokazuje dostępne akcje. Na telefonie stuknij postać lub przedmiot, żeby zobaczyć podgląd i akcje razem.",
  docs: "loot-list",
} satisfies ChangelogEntry;
