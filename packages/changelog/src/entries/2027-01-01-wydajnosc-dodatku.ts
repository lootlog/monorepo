import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2027-01-01",
  type: "improvement",
  surfaces: ["game-client"],
  title: "Lootlog mniej obciąża grę podczas farmienia",
  summary:
    "Timery, czat i lista graczy odświeżają mniej elementów naraz. Dodatek zużywa też mniej czasu procesora przy wyświetlaniu aur i wykrywaniu wielu przeciwników jednocześnie.",
  docs: "timers",
} satisfies ChangelogEntry;
