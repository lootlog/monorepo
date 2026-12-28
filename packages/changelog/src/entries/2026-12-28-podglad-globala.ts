import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-28",
  type: "feature",
  surfaces: ["game-client"],
  title: "Szybka odpowiedź na Globalu",
  summary:
    "Na NI i SI zobaczysz nowe wiadomości w prawym dolnym rogu gry, nawet gdy Global jest zamknięty. Kliknij napis „Global”, żeby od razu napisać odpowiedź. Przez resztę tekstu możesz klikać w grę. Podgląd możesz wyłączyć w ustawieniach wyglądu czatu.",
  docs: "chat",
} satisfies ChangelogEntry;
