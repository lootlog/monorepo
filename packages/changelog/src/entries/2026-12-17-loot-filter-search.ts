import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-17",
  type: "improvement",
  surfaces: ["web"],
  title: "Czytelniejsze wyszukiwanie w filtrach łupów",
  summary:
    "Długie nazwy przedmiotów, potworów i graczy zobaczysz w całości. Przyciskiem × wyczyścisz tekst wyszukiwania bez usuwania wybranych pozycji.",
  docs: "loot-list",
} satisfies ChangelogEntry;
