import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-18",
  type: "feature",
  surfaces: ["web"],
  title: "Szansa na złapanie łupu",
  summary:
    "Pod przedmiotem na liście łupów widać, jaką szansę miał gracz, który go złapał. Lootlog dzieli ją po równo między profesje, które mogą założyć przedmiot, a gdy nikt w grupie nie może, między całą grupę. Przy pewnym łupie, np. solo albo z kolosa, procentu nie ma.",
  docs: "loot-list",
} satisfies ChangelogEntry;
