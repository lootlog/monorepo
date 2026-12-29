import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-28",
  type: "improvement",
  surfaces: ["game-client", "web"],
  title: "Które mapy ekipa już sprawdziła?",
  summary:
    "W Poszukiwaniach zobaczysz, kto i kiedy sprawdził każdą mapę. Nawet jeśli ktoś przerwie trasę, reszta ekipy może sprawdzić, gdzie jeszcze warto zajrzeć.",
  docs: "heroes",
} satisfies ChangelogEntry;
