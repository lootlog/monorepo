import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-22",
  type: "feature",
  surfaces: ["game-client", "web"],
  title: "Biegaj za herosami razem z ekipą",
  summary:
    "Nowe okienko Bieganie pokazuje, kto teraz biegnie za herosem i kiedy ostatnio było pusto. Dodatek sam liczy sprawdzone mapy i podpowiada następną. W panelu, na stronie Herosi, znajdziesz historię biegów i tygodniowy ranking.",
  docs: "heroes",
} satisfies ChangelogEntry;
