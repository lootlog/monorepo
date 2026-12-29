import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-28",
  type: "improvement",
  surfaces: ["game-client"],
  title: "Daty respów i zastępstwa w Eventach",
  summary:
    "Przy godzinach respu widzisz teraz datę. W opcjach mapy możesz poprosić o zmianę wszystkich lub jednego gracza. Organizację przełączysz tak jak w Timerach i Poszukiwaniach.",
  docs: "events",
} satisfies ChangelogEntry;
