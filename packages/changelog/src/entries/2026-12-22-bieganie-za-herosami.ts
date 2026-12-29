import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-22",
  type: "feature",
  surfaces: ["game-client", "web"],
  title: "Szukaj herosów razem z ekipą",
  summary:
    "W oknie Poszukiwania zobaczysz, kto już szuka herosa i które mapy zostały do sprawdzenia. Możesz dołączyć do grupy, a dodatek podpowie Ci następną mapę. W panelu Herosi znajdziesz historię poszukiwań i tygodniowy ranking.",
  docs: "heroes",
} satisfies ChangelogEntry;
