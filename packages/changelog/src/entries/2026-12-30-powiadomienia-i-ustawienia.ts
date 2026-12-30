import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-30",
  type: "fix",
  surfaces: ["web", "discord", "game-client"],
  title: "Ostrzeżenie przed usunięciem reguł i cofanie niezapisanych zmian",
  summary:
    "Przed usunięciem kanału Discorda z Lootloga zobaczysz, ile reguł straci jedyny kanał. Gdy nie uda się zapisać kilku zmian z rzędu, lista Lootlogów w grze i filtry na dashboardzie wrócą do ostatnich zapisanych ustawień.",
  docs: "discord",
} satisfies ChangelogEntry;
