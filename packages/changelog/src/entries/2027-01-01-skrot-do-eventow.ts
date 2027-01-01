import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2027-01-01",
  type: "improvement",
  surfaces: ["game-client"],
  title: "Eventy pod skrótem Shift+E",
  summary:
    "Skrótem Shift+E otworzysz lub zamkniesz okno Eventów. Po ponownym zalogowaniu wrócisz do ostatnio wybranego potwora. Dodatek pamięta wybór osobno dla każdego świata i organizacji.",
  docs: "events",
} satisfies ChangelogEntry;
