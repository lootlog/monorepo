import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-18",
  type: "fix",
  surfaces: ["discord"],
  title: "Czytelne nicki w losowaniu i pojedynku",
  summary:
    "W /noob-dnia i /pojedynek zobaczysz nazwę gracza z serwera i jego login, nawet gdy Discord wyświetlał wcześniej sam numer konta.",
  docs: "discord",
} satisfies ChangelogEntry;
