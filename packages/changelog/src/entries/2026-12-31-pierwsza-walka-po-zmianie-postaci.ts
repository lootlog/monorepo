import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-31",
  type: "fix",
  surfaces: ["game-client"],
  title: "Pierwsza walka po zmianie postaci",
  summary:
    "Lootlog może zapamiętać pierwszą walkę, gdy dodatek jeszcze się ładuje. Po przerwie w odbiorze danych sam próbuje ponownie połączyć się z grą. W Informacjach skopiujesz raport o połączeniu, a w Logach sprawdzisz powód pominięcia rozpoznanego łupu. Link do aktualizacji starszego skryptu Tampermonkey znajdziesz na czacie i w Informacjach.",
  docs: "settings",
} satisfies ChangelogEntry;
