import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-19",
  type: "fix",
  surfaces: ["web"],
  title: "Odliczanie na pustych mapach eventowych",
  summary:
    "Na przypisanej mapie bez aktywnych graczy licznik pojawia się od razu. Znak ≈ oznacza czas przybliżony do momentu, gdy serwer potwierdzi początek przerwy.",
  docs: "events",
} satisfies ChangelogEntry;
