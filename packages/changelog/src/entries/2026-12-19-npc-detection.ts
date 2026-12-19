import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-19",
  type: "fix",
  surfaces: ["game-client"],
  title: "Powiadomienia i timery po zmianie mapy",
  summary:
    "Niepełne dane jednego potwora nie blokują już powiadomień na czacie Lootloga i zapisu timerów pozostałych potworów na mapie.",
  docs: "timers",
} satisfies ChangelogEntry;
