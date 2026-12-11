import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-11",
  type: "feature",
  highlight: true,
  surfaces: ["web"],
  title: "Zarządzanie timerami w aplikacji webowej",
  summary:
    "Na stronie timerów dodasz ręczny timer, zresetujesz go albo usuniesz, a w historii przywrócisz usunięty, tak jak w grze.",
  docs: "timers",
} satisfies ChangelogEntry;
