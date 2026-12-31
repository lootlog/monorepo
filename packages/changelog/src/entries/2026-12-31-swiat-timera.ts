import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-31",
  type: "fix",
  surfaces: ["game-client", "web"],
  title: "Ręczne timery trafiają na właściwy świat",
  summary:
    "Gdy na Twoim świecie nie ma jeszcze timerów, dodatek nie wybiera już sam innego świata. Przy grupowaniu używa świata postaci. W grze i na stronie zmiana świata poza formularzem nie przenosi wpisanych danych na nowy świat.",
  docs: "timers",
} satisfies ChangelogEntry;
