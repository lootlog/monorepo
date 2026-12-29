import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-28",
  type: "feature",
  surfaces: ["game-client", "web"],
  title: "Kto ostatnio sprawdził resp herosa?",
  summary:
    "Rozwiń herosa w grze lub otwórz zakładkę „Respy” w panelu poszukiwań. Zobaczysz, kto i kiedy miał dane miejsce w zasięgu wzroku, nawet jeśli nikt nie rozpoczął poszukiwań.",
  docs: "heroes",
} satisfies ChangelogEntry;
