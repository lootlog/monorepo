import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2027-01-01",
  type: "improvement",
  surfaces: ["wiki"],
  docs: "settings",
  title: "Sprawdź build w tych samych warunkach walki",
  summary:
    "Gdy otworzysz symulator z wyniku wyszukiwania buildu, zachowasz wybór rozpoczynającego walkę, przewagę poziomu i ustawienie błogosławieństw. Możesz też pominąć błogosławieństwa w samym symulatorze bez zdejmowania ich z postaci.",
} satisfies ChangelogEntry;
