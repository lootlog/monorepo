import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-30",
  type: "fix",
  surfaces: ["game-client", "web", "discord"],
  title: "Usunięte timery nie wracają po ponownym zgłoszeniu zabicia",
  summary:
    "Gdy gra ponownie zgłosi to samo zabicie, usunięty timer nie wróci na listę ani nie wywoła kolejnego powiadomienia na Discordzie. Otwarta historia na stronie pokazuje też zmiany innych graczy bez odświeżania strony.",
  docs: "timers",
} satisfies ChangelogEntry;
