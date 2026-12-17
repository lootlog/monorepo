import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-17",
  type: "improvement",
  surfaces: ["web"],
  title: "Wyszukiwanie terminów na expowisku",
  summary:
    "Wybierz długość rezerwacji, dni tygodnia i porę rozpoczęcia, np. dwie godziny w weekend wieczorem. Lootlog pokaże do trzech terminów z dniem tygodnia, datą i godzinami. Przy kolejnym wyszukiwaniu w tej przeglądarce filtry będą już ustawione. Na małych ekranach możesz też przewinąć kalendarz do pola godziny.",
  docs: "reservations",
} satisfies ChangelogEntry;
