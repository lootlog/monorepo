import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-28",
  type: "improvement",
  surfaces: ["game-client", "web"],
  title: "Poszukiwania herosów bez zapisów",
  summary:
    "Wybierz herosa i sprawdź wszystkie jego respy na dwóch różnych mapach w ciągu 5 minut. Ekipa zobaczy, że szukasz, a obie mapy trafią na wspólną listę. Kółka podpowiedzą Ci, gdzie zajrzeć już na pierwszej mapie.",
  docs: "heroes",
} satisfies ChangelogEntry;
