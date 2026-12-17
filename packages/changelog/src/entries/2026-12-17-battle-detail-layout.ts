import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-17",
  type: "improvement",
  surfaces: ["web"],
  title: "Nowy układ szczegółów walki",
  summary:
    "Przebieg walki jest teraz na środku, pod wykresem HP, a drużyny, bilans i statystyki po bokach. Strzałkami przy numerze tury przejdziesz do poprzedniej lub następnej tury.",
  docs: "battle-panel",
} satisfies ChangelogEntry;
