import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-19",
  type: "fix",
  surfaces: ["web"],
  title: "Terminy rezerwacji po zmianie expowiska i czasu",
  summary:
    "Po przejściu na inne expowisko nie można już przypadkiem anulować rezerwacji z poprzedniego kalendarza. W dni zmiany czasu wieczorne rezerwacje wyświetlają się o właściwej godzinie.",
  docs: "reservations",
} satisfies ChangelogEntry;
