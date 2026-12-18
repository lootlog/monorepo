import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-18",
  type: "improvement",
  surfaces: ["web"],
  title: "Łatwiej porównasz łupy z potworów",
  summary:
    "W swoich statystykach i statystykach Lootloga od razu widzisz, ile legend i heroików wypadło z potworów w pierwszej dziesiątce rankingu. Tabela pokazuje też ich sumę. Na wykresie porównasz obie rzadkości na tej samej skali.",
  docs: "loot-list",
} satisfies ChangelogEntry;
