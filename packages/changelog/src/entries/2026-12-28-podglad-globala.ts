import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-28",
  type: "feature",
  surfaces: ["game-client"],
  title: "Szybka odpowiedź na Globalu",
  summary:
    "Na NI i SI zobaczysz nowe wiadomości w prawym dolnym rogu gry, nawet gdy Global jest zamknięty. Kliknij podgląd, żeby od razu napisać odpowiedź. Podgląd możesz wyłączyć w ustawieniach wyglądu czatu.",
  docs: "chat",
} satisfies ChangelogEntry;
