import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-11-22",
  type: "improvement",
  surfaces: ["web"],
  title: "Wybierz, z których potworów losować legendy na kole",
  summary:
    "Domyślnie legendy z herosów i tytanów nie mają koła. Zmienisz to w Ustawienia → Ogólne → Losowanie legend.",
  docs: "loot-list",
} satisfies ChangelogEntry;
