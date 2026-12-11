import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-11",
  type: "feature",
  highlight: true,
  surfaces: ["web", "game-client"],
  title: "Ogłoszenia Organizacji w grze",
  summary:
    "Administracja ustawia krótkie ogłoszenie w ustawieniach Lootloga. Członkowie zobaczą je po wejściu do gry jako linię na czacie Margonem i przypięte na górze czatu Lootloga. Ukryjesz je w Ustawienia → Czat → Filtry.",
  docs: "chat",
} satisfies ChangelogEntry;
