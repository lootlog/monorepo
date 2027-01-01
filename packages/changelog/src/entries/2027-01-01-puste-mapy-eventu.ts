import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2027-01-01",
  type: "improvement",
  surfaces: ["web"],
  title: "Mapy bez obstawy prosto z listy eventów",
  summary:
    "Na liście eventów zobaczysz, które potwory teraz respią i ile czasu zostało do min lub max respu. Kliknij „Pokaż mapy bez obstawy”, żeby sprawdzić, gdzie brakuje graczy.",
  docs: "events",
} satisfies ChangelogEntry;
