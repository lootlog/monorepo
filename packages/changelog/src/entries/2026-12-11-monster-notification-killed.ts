import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-11",
  type: "feature",
  surfaces: ["game-client"],
  title: "Powiadomienie o potworze pokazuje, że został zbity",
  summary:
    "Gdy ktoś z Organizacji zbije zgłoszonego potwora, jego powiadomienie mignie na czerwono, obrazek poszarzeje, a zamiast przycisku pojawi się napis „Zbity”.",
  docs: "heroes",
} satisfies ChangelogEntry;
