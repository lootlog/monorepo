import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-25",
  type: "improvement",
  surfaces: ["web"],
  title: "Więcej łupów na jednym ekranie",
  summary:
    "Na szerokiej liście gracze i przedmioty pojawiają się obok opisu walki. Najedź na gracza, żeby podświetlić jego łup. W filtrach łatwiej porównasz typy potworów ułożone w równych kolumnach.",
  docs: "loot-list",
} satisfies ChangelogEntry;
