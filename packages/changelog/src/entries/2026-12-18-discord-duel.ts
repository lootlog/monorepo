import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-18",
  type: "improvement",
  surfaces: ["discord"],
  title: "Czytelniejsze pojedynki i rankingi na Discordzie",
  summary:
    "W /pojedynek zobaczysz wynik nad statystykami obu graczy. Pogrubione liczby pokazują, kto zdobył punkt w każdej kategorii. W /pasozyt i /pechowiec najważniejsza liczba jest teraz tuż obok nicku.",
  docs: "discord",
} satisfies ChangelogEntry;
