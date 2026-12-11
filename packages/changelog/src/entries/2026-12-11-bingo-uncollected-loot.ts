import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-11",
  type: "improvement",
  surfaces: ["web"],
  title: "Bingo ostrzega o łupach, których Lootlog nie zbiera",
  summary:
    "Pole z łupem pokaże, których potworów i rzadkości nie zbiera konfiguracja Organizacji, a administracja włączy je od razu w edytorze pola.",
  docs: "clan-features",
} satisfies ChangelogEntry;
