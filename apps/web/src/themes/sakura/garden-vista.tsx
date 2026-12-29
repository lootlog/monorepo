import { usePresentedPathname } from "@/lib/router/use-presented-location";
import type { SakuraSettings } from "@lootlog/schema/interactive-theme";
import Garden from "./garden";
import "./vista.css";

const vistas = new Map([
  ["timers", "lake"],
  ["events", "lake"],
  ["battle-panel", "lake"],
  ["reservations", "pass"],
  ["hero-sightings", "pass"],
  ["notifications", "pass"],
  ["docs", "pass"],
  ["bingo", "pass"],
]);

export default function GardenVista({
  settings,
}: {
  settings: SakuraSettings;
}) {
  const [, , section, detail] = usePresentedPathname().split("/");
  const place = section && !detail && vistas.get(section);

  if (!place || settings.opacity === 0) return null;

  return (
    <div aria-hidden="true" className="garden-horizon" data-place={place}>
      <Garden settings={settings} slot="vista" />
    </div>
  );
}
