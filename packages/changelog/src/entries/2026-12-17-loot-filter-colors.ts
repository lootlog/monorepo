import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-17",
  type: "improvement",
  surfaces: ["web"],
  title: "Kolory szybkich filtrów łupów",
  summary:
    "Przy tworzeniu lub edycji własnego filtra wybierzesz jego kolor. Po zwinięciu panelu łatwiej odróżnisz skróty z tą samą ikoną. Obwódka pokazuje, który filtr jest włączony.",
  docs: "loot-list",
} satisfies ChangelogEntry;
