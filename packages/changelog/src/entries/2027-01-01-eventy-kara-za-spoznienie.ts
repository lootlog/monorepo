import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2027-01-01",
  type: "improvement",
  surfaces: ["web"],
  title: "Punkty za obstawę po odczekaniu spóźnienia",
  summary:
    "W zaawansowanej punktacji eventu możesz wstrzymać podstawę lub bonus na tyle minut, ile gracz się spóźnił, maksymalnie na 30 minut. Dotychczasowe reguły nie zmieniają się.",
  docs: "events",
} satisfies ChangelogEntry;
