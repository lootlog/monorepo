import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2027-01-01",
  type: "improvement",
  surfaces: ["game-client"],
  title: "Timery i aury mniej obciążają grę podczas farmienia",
  summary:
    "Dodatek zużywa mniej czasu procesora, gdy na mapie pojawiają się gracze, w walce zmienia się zdrowie drużyny lub na długiej liście odświeża się jeden timer.",
  docs: "timers",
} satisfies ChangelogEntry;
