import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-25",
  type: "improvement",
  surfaces: ["web"],
  title: "Wyszukiwanie herosów po mapie",
  summary:
    "W zakładce Wykryci znajdziesz herosa po nazwie mapy, także bez polskich znaków. W Bieganiu możesz przejść z bieżących wyników do historii bez ponownego wpisywania nazwy herosa.",
  docs: "heroes",
} satisfies ChangelogEntry;
