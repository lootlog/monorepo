import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-28",
  type: "improvement",
  surfaces: ["game-client"],
  title: "Osobne koordy respów na tej samej mapie",
  summary:
    "Rozwiń herosa w Poszukiwaniach, żeby zobaczyć, kto sprawdził każde miejsce i które koordy nie mają jeszcze zapisanej wizyty.",
  docs: "heroes",
} satisfies ChangelogEntry;
