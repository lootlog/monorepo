import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-28",
  type: "improvement",
  surfaces: ["web"],
  title: "Koordy na trasie poszukiwań herosa",
  summary:
    "Rozwiń licznik map w zakładce „Teraz” lub „Historia”. Przy każdej mapie zobaczysz znane koordy respu herosa, także gdy jest ich kilka.",
  docs: "heroes",
} satisfies ChangelogEntry;
