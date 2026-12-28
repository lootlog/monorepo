import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-28",
  type: "improvement",
  surfaces: ["game-client", "web"],
  title: "Dokończ poszukiwania po innym graczu",
  summary:
    "Jeśli ktoś przerwie poszukiwania po 9 z 32 map, kliknij „Wznów” w grze i sprawdź pozostałe 23. W panelu znajdziesz takie trasy w sekcji „Do wznowienia”.",
  docs: "heroes",
} satisfies ChangelogEntry;
