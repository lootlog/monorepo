import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-18",
  type: "improvement",
  surfaces: ["game-client"],
  title: "Czytelniejszy filtr typów timerów",
  summary:
    "Filtr typów potworów w timerach jest prostszy: kliknięcie typu włącza go albo wyłącza, a przycisk Wszystkie od razu przywraca pełną listę. Po zawężeniu przycisk filtra pokazuje kolorowe skróty widocznych typów, np. E2, H i T.",
  docs: "timers",
} satisfies ChangelogEntry;
