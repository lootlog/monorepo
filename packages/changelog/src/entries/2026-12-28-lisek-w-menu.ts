import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-28",
  type: "fix",
  surfaces: ["web"],
  title: "Lisek przy długim menu",
  summary:
    "Lisek w ogrodzie reaguje na ruch kursora także wtedy, gdy pod menu jest mało miejsca. Przy długiej liście opcji przewiń menu do końca, żeby go zobaczyć.",
  docs: "themes",
} satisfies ChangelogEntry;
