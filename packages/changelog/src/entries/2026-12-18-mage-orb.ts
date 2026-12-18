import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-18",
  type: "fix",
  surfaces: ["wiki"],
  title: "Symulator uwzględnia żywioł orbu maga",
  summary:
    "Mag z różdżką ognia i orbem błyskawic może używać Porażenia i Elektrycznej bariery. Symulator już nie pomija tych umiejętności w kolejce.",
} satisfies ChangelogEntry;
