import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-26",
  type: "improvement",
  surfaces: ["web"],
  title: "Legendy łatwiej zauważyć",
  summary:
    "Pomarańczowa poświata wyróżnia legendy na liście łupów, w szczegółach, w ostatnich zdarzeniach na dashboardzie i w statystykach łupów, także na liście wszystkich legend. Gdy w podglądzie brakuje miejsca, legendy widać jako pierwsze.",
  docs: "loot-list",
} satisfies ChangelogEntry;
