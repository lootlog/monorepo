import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-18",
  type: "fix",
  surfaces: ["discord"],
  title: "Noob dnia tylko spośród obecnych członków serwera",
  summary:
    "Komendy /noob-dnia, /pasozyt i /pechowiec pomijają osoby, które opuściły serwer Discord lub zostały z niego usunięte. Do pojedynku też możesz wybrać tylko obecnych członków.",
  docs: "discord",
} satisfies ChangelogEntry;
