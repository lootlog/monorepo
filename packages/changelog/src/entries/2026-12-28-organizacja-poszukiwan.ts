import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-28",
  type: "improvement",
  surfaces: ["game-client"],
  title: "Wybór organizacji w Poszukiwaniach",
  summary:
    "Na górze okna Poszukiwania możesz wybrać, z którą ekipą szukasz herosa. Dodatek zapamięta wybór dla tej postaci również w Timerach.",
  docs: "heroes",
} satisfies ChangelogEntry;
