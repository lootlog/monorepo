import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-31",
  type: "fix",
  surfaces: ["game-client"],
  title: "Czat nie przechwytuje klawiszy ruchu po wejściu do gry",
  summary:
    "Po zalogowaniu lub zmianie postaci możesz od razu ruszyć klawiszami WASD. Litery nie trafiają już do otwartego okna czatu.",
  docs: "chat",
} satisfies ChangelogEntry;
