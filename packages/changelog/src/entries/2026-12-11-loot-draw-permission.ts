import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-11",
  type: "improvement",
  surfaces: ["web", "game-client"],
  title: "Osobne uprawnienie do losowania łupów",
  summary:
    "Losowanie łupów ma własne uprawnienie, niezależne od archiwizacji. Web i gra pokazują przyciski akcji tylko tym, którzy mają do nich dostęp.",
  docs: "permissions",
} satisfies ChangelogEntry;
