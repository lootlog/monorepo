import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-21",
  type: "improvement",
  surfaces: ["web", "game-client"],
  title: "Zmiana linków do starszych walk",
  summary:
    "Najstarsze linki do walk przestały działać. Walki i statystyki nadal znajdziesz w historii. Otwórz walkę w Panelu walk i skopiuj nowy link, żeby ponownie ją udostępnić.",
  docs: "battle-panel",
} satisfies ChangelogEntry;
