import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-22",
  type: "improvement",
  surfaces: ["web"],
  title: "Szybciej znajdziesz mapę do obstawienia",
  summary:
    "Zaznaczysz kilka map albo całą lokację i zapiszesz się na nie jednym kliknięciem. Każda mapa pokazuje, czy ktoś na niej stoi, był tam niedawno, czy jest pusta. Na górze eventu masz listę swoich map. Przy rozliczaniu okna podpowiadamy czas bicia i wyjaśniamy, co trzeba poprawić.",
  docs: "events",
} satisfies ChangelogEntry;
