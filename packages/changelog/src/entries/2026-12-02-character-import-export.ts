import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-02",
  type: "feature",
  highlight: true,
  surfaces: ["wiki", "game-client"],
  title: "Przenoszenie postaci z gry do wiki",
  summary:
    "W ustawieniach Lootloga, w zakładce Wiki, wyślesz ekwipunek, umiejętności i biegłość postaci do zestawu albo symulatora walki. W wiki zaimportujesz też ekwipunek z linku do profilu Margonem.",
  docs: "settings",
} satisfies ChangelogEntry;
