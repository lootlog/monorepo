import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-28",
  type: "feature",
  surfaces: ["game-client"],
  title: "Papierowe żurawie i Wilk burzy",
  summary:
    "W ustawieniach Wygląd → Aura postaci możesz teraz przywołać stado żurawi z origami lub wilka, który biegnie Twoim tropem i reaguje na menu kontekstowe gry. Obie aury są dostępne na tych samych zasadach co Kyubi. W starym interfejsie aury zdobią teraz również dymki postaci.",
  docs: "settings",
} satisfies ChangelogEntry;
