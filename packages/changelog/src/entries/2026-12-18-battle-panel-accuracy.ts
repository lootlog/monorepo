import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-18",
  type: "improvement",
  surfaces: ["web", "wiki"],
  title: "Panel walk wychodzi z bety",
  summary:
    "Sprawdziliśmy statystyki walk z symulatorem na Wiki i poprawiliśmy rozbieżności. Trafione obrażenia liczą teraz też umiejętności i obrażenia nieuchronne, leczenie obejmuje wampiryzm i szacowane leczenie grupowe, a kontratak nie jest już liczony jako tura. Przy krytykach, przebiciach, unikach, blokach i kontrach widzisz procent ataków, a najechanie na nazwę statystyki pokazuje jej definicję. Na światach anglojęzycznych panel widzi utracone tury i poddania.",
  docs: "battle-panel-mechanics",
} satisfies ChangelogEntry;
