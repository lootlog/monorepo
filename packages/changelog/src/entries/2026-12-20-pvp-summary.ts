import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-20",
  type: "feature",
  surfaces: ["game-client"],
  title: "Podsumowanie PvP i bilans z rywalem w grze",
  summary:
    "Po walce porównasz obrażenia i bonusy legendarne, otworzysz szczegóły lub udostępnisz link. Najedź na gracza, żeby sprawdzić swój bilans. W Panelu walk możesz też włączyć ikony nad rywalami i na liście „Kto tu jest”.",
  docs: "battle-panel",
} satisfies ChangelogEntry;
