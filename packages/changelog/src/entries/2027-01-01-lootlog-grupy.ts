import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2027-01-01",
  type: "improvement",
  surfaces: ["web", "game-client", "discord"],
  title: "Jedna nazwa dla Lootloga grupy",
  summary:
    "W panelu, w grze i na Discordzie wspólne miejsce na łupy, timery i ogłoszenia nazywa się teraz „Lootlog”. Każdy Lootlog jest powiązany z jednym serwerem Discord.",
  docs: "getting-started",
} satisfies ChangelogEntry;
