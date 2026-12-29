import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-28",
  type: "fix",
  surfaces: ["game-client", "web"],
  title: "Dokończ poszukiwania nawet przy 31/32",
  summary:
    "Żeby dołączyć do ekipy lub wznowić trasę, sprawdź wszystkie respy na jednej z pozostałych map. Powroty na zaliczone mapy nie wznawiają poszukiwań. Na różnych światach możesz szukać niezależnie.",
  docs: "heroes",
} satisfies ChangelogEntry;
