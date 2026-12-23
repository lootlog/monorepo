import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-23",
  type: "improvement",
  surfaces: ["web"],
  title: "Ranking eventu bez niejasności",
  summary:
    "Gracze z tą samą liczbą punktów zajmują teraz to samo miejsce. W historii bić od razu widać punkty, które nie liczą się do rankingu, bo gracz nie potwierdził udziału. Najdłuższa obstawa w statystykach trwającego eventu nie dolicza już godzin, które dopiero nadejdą.",
  docs: "events",
} satisfies ChangelogEntry;
