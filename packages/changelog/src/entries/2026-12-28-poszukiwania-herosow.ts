import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-28",
  type: "improvement",
  surfaces: ["game-client", "web"],
  title: "Krótsze trasy podczas poszukiwań herosów",
  summary:
    "W grze i panelu znajdziesz teraz zakładkę „Poszukiwania”. Dodatek podpowiada, przez którą mapę ruszyć do celu. Przy dłuższych poszukiwaniach porównuje różne trasy, żeby ograniczyć powroty przez te same mapy.",
  docs: "heroes",
} satisfies ChangelogEntry;
