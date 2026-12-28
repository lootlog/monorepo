import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-28",
  type: "improvement",
  surfaces: ["game-client"],
  title: "Usunięcie czatu globalnego",
  summary:
    "Z gry zniknęły okno Global, skrót na pasku i podgląd wiadomości ze wszystkich światów. Czat organizacji i Szybki czat działają jak wcześniej.",
  docs: "chat",
} satisfies ChangelogEntry;
