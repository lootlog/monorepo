import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-31",
  type: "fix",
  surfaces: ["game-client"],
  title: "Pierwsza walka po zmianie postaci",
  summary:
    "Lootlog wcześniej zaczyna śledzić walki, żeby nie zgubić zabicia i łupu tuż po zmianie postaci. Jeśli pominie rozpoznany łup, w Diagnostyce w zakładce Logi znajdziesz nazwę przedmiotu i powód.",
  docs: "settings",
} satisfies ChangelogEntry;
