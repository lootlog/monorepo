import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-17",
  type: "feature",
  highlight: true,
  surfaces: ["discord", "web"],
  title: "Interaktywny bot Discord, tablice na żywo i nowe komendy",
  summary:
    "Rezerwuj i anuluj expowiska, obstawiaj mapy eventowe, obserwuj przedmioty, przeglądaj dokumenty, walki PvP i Otchłań oraz ustawiaj do pięciu tablic na żywo na serwerze Discord.",
  docs: "/docs/discord",
} satisfies ChangelogEntry;
