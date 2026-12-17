import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-17",
  type: "fix",
  surfaces: ["game-client", "web"],
  title: "Zmiany zbieranych rzadkości działają od następnego łupu",
  summary:
    "Po włączeniu rzadkości w ustawieniach Lootloga dodatek mógł przez 10 minut pomijać podobne łupy. Teraz uwzględnia zmianę już przy kolejnym łupie z walki lub dialogu.",
  docs: "lootlog-settings",
} satisfies ChangelogEntry;
