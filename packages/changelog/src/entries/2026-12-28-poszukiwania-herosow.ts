import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-28",
  type: "improvement",
  surfaces: ["game-client", "web"],
  title: "Krótsze trasy podczas poszukiwań herosów",
  summary:
    "W grze i panelu znajdziesz teraz zakładkę „Poszukiwania”. Dodatek układa mapy według znanych przejść i podpowiada, przez którą mapę ruszyć do celu.",
  docs: "heroes",
} satisfies ChangelogEntry;
