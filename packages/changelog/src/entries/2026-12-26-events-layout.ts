import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-26",
  type: "improvement",
  surfaces: ["web"],
  title: "Potwory na liście eventów i wygodniejsze filtry na telefonie",
  summary:
    "Na karcie aktywnego eventu od razu zobaczysz potwory i liczbę pustych map. Na telefonie otworzysz filtry rankingu i historii jednym przyciskiem. W wyszukiwarce eventów i obstawy możesz pomijać polskie znaki.",
  docs: "events",
} satisfies ChangelogEntry;
