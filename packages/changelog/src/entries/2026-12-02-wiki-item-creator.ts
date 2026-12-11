import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-02",
  type: "feature",
  highlight: true,
  surfaces: ["wiki"],
  title: "Kreator przedmiotów w wiki",
  summary:
    "Każdy może stworzyć własny przedmiot albo zacząć od istniejącego, z podglądem ulepszeń i bonusu +5. Zapisane przedmioty pojawiają się na liście przedmiotów i w wyszukiwarce.",
} satisfies ChangelogEntry;
