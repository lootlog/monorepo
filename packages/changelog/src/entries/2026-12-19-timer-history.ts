import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-19",
  type: "fix",
  surfaces: ["game-client", "web"],
  title: "Pełniejsza historia timerów",
  summary:
    "Zmiany timerów niewidocznych dla Twoich ról nie zajmują już miejsca w historii. Łatwiej znaleźć ostatnio usunięty timer i go przywrócić.",
  docs: "timers",
} satisfies ChangelogEntry;
