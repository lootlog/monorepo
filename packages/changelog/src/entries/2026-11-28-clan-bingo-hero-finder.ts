import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-11-28",
  type: "fix",
  surfaces: ["web", "game-client"],
  title:
    "Wykrycie herosa w Clan Bingo zalicza się tylko pierwszej osobie, która wyśle powiadomienie w grze",
} satisfies ChangelogEntry;
