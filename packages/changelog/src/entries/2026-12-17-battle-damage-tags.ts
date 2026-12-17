import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-17",
  type: "improvement",
  surfaces: ["web"],
  title: "Dokładniejsze ikony obrażeń w walkach",
  summary:
    "Ikony przy postaci pokazują główny żywioł i mniejszą ikoną dodatkowy, na przykład zimne strzały tropiciela. Buildy fizyczne mają własną ikonę, a ciężka rana wojownika nie oznacza już głębokiej rany.",
  docs: "battle-panel",
} satisfies ChangelogEntry;
