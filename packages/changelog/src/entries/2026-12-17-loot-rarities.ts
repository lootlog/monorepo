import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-17",
  type: "fix",
  surfaces: ["game-client", "web"],
  title: "Dodatek szybciej uwzględnia nowe rzadkości łupów",
  summary:
    "Po włączeniu rzadkości w ustawieniach Lootloga dodatek mógł przez 10 minut pomijać podobne łupy. Teraz sprawdza je ponownie po otrzymaniu zmiany lub po ponownym połączeniu. Jeśli powiadomienie zaginie, opóźnienie wyniesie najwyżej minutę.",
  docs: "lootlog-settings",
} satisfies ChangelogEntry;
