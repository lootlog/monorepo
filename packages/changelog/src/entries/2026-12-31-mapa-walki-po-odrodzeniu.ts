import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-31",
  type: "fix",
  surfaces: ["game-client", "web", "wiki"],
  title: "Mapa walki przy łupach po odrodzeniu",
  summary:
    "Gdy po śmierci w grupie odrodzisz się na innej mapie, Lootlog zapisze łup i pozycje potworów na mapie walki. Przy legendzie do listy obecnych nie trafią gracze z miejsca odrodzenia.",
  docs: "loot-list",
} satisfies ChangelogEntry;
