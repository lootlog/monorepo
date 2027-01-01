import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-31",
  type: "fix",
  surfaces: ["game-client"],
  title: "Zmiana skrótu lub timera zachowuje pozostałe ustawienia",
  summary:
    "Gdy grasz w dwóch przeglądarkach na tym samym koncie Discord, możesz przypiąć różne timery i zachować oba przypięcia. Jeśli przeglądarka nie zapisze lokalnych ustawień, w oknie ustawień zobaczysz komunikat i przycisk „Ponów”.",
  docs: "settings",
} satisfies ChangelogEntry;
