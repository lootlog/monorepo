import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-02",
  type: "improvement",
  surfaces: ["wiki"],
  title: "Symulator walki tłumaczy każdą turę",
  summary:
    "Szczegóły tury pokazują, z czego biorą się szanse na krytyk, blok, unik i przebicie oraz jakie modyfikatory zmieniły obrażenia. Symulację rozegrasz też 10 000, 25 000 albo 50 000 razy.",
} satisfies ChangelogEntry;
