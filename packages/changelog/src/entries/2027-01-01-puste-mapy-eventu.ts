import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2027-01-01",
  type: "improvement",
  surfaces: ["web"],
  title: "Puste mapy prosto z listy eventów",
  summary:
    "Na liście eventów zobaczysz, które potwory teraz respią i ile czasu zostało do min lub max respu. Kliknij „Pokaż puste mapy”, żeby przejść prosto do map bez obstawy.",
  docs: "events",
} satisfies ChangelogEntry;
