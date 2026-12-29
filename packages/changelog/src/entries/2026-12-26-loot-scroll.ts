import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-26",
  type: "improvement",
  surfaces: ["web"],
  title: "Płynniejsze przewijanie łupów",
  summary:
    "Na liście i w siatce łupów wpisy mają wyrównaną wysokość. Gdy doczytują się starsze łupy, łatwiej utrzymać miejsce na liście, a suwak od razu pokazuje nową długość strony.",
  docs: "loot-list",
} satisfies ChangelogEntry;
