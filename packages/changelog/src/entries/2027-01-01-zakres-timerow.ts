import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2027-01-01",
  type: "fix",
  surfaces: ["game-client"],
  title: "Timery spoza zakresu poziomów w podglądzie",
  summary:
    "W opcjach timerów możesz podejrzeć ukryte timery i te spoza wybranego zakresu bez kasowania filtrów. Przy wpisywaniu górnego poziomu nie tracisz już dolnej granicy.",
  docs: "timers",
} satisfies ChangelogEntry;
