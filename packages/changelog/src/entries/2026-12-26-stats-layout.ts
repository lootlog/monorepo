import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-26",
  type: "improvement",
  surfaces: ["web"],
  title: "Wyszukiwanie w rankingu zachowuje miejsce gracza",
  summary:
    "Po wpisaniu nazwy członka widzisz jego miejsce w pełnym rankingu dla wybranych filtrów. W Biciach od razu widać, który typ potwora wybrano dla obu rankingów. Na telefonie podsumowania bić i łupów zajmują mniej miejsca, a na komputerze wyczyścisz filtry jednym kliknięciem.",
  docs: "loot-list",
} satisfies ChangelogEntry;
