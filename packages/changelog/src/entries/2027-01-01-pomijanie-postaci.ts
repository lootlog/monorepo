import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2027-01-01",
  type: "improvement",
  surfaces: ["web"],
  title: "Pomiń wybrane postacie w statystykach łupów i legend",
  summary:
    "W zakładkach Łupy i Legendy możesz pominąć jedną lub kilka postaci, na przykład te, na których grasz na zastępstwie. Nadal zobaczysz łupy ze wspólnych walk pozostałych postaci.",
  docs: "dashboard",
} satisfies ChangelogEntry;
