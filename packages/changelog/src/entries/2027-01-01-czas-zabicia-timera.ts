import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2027-01-01",
  type: "improvement",
  surfaces: ["game-client", "web"],
  title: "Ręczny timer od godziny zabicia",
  summary:
    "Podaj przybliżoną godzinę zabicia albo kliknij „5 min temu”, a Lootlog obliczy okno odrodzenia. Wyszukasz potwora nawet po usunięciu jego automatycznego timera. Przy własnych datach możesz zostawić pusty koniec, jeśli znamy maksymalny czas odrodzenia potwora.",
  docs: "timers",
} satisfies ChangelogEntry;
