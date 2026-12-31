import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-31",
  type: "fix",
  surfaces: ["game-client"],
  title: "Pierwsza walka po zmianie postaci",
  summary:
    "Lootlog wcześniej zaczyna śledzić walki, żeby nie zgubić zabicia i łupu tuż po zmianie postaci. Jeśli pominie łup, który rozpoznał, w zakładce Logi znajdziesz nazwę przedmiotu i powód. Jeśli masz starszy skrypt Tampermonkey, na czacie Lootloga i w Informacjach zobaczysz link do aktualizacji.",
  docs: "settings",
} satisfies ChangelogEntry;
