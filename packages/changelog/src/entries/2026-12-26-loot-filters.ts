import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-26",
  type: "improvement",
  surfaces: ["web"],
  title: "Szybkie filtry bez rozsuwania listy łupów",
  summary:
    "Na pasku skrótów otworzysz wybraną kategorię, a w menu ⋮ edytujesz lub usuniesz własny filtr. W edytorze sprawdzisz wygląd skrótu i dowiesz się, który zestaw ma już takie same warunki.",
  docs: "loot-list",
} satisfies ChangelogEntry;
