import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-26",
  type: "improvement",
  surfaces: ["web"],
  title: "Szybszy wybór expowiska",
  summary:
    "Na dużym ekranie wybierzesz wolne lub przypięte expowiska jednym kliknięciem. Lista pokazuje teraz te same potwory co siatka, a na telefonie widać więcej expowisk naraz.",
  docs: "reservations",
} satisfies ChangelogEntry;
