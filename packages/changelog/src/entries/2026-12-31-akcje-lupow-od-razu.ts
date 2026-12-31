import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-31",
  type: "improvement",
  surfaces: ["web"],
  title: "Akcje postaci i przedmiotów po jednym kliknięciu",
  summary:
    "Kliknij postać lub przedmiot na liście łupów, żeby od razu zobaczyć szczegóły i wszystkie akcje. Nie trzeba już wybierać „Pokaż akcje”.",
  docs: "loot-list",
} satisfies ChangelogEntry;
