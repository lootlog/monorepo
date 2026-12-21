import { useTranslation } from "@/i18n/translation";
import { PVP_ICON_TYPES } from "@lootlog/domain/settings-documents";
import { pvpIcons } from "@/lib/pvp-marker";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { SettingsRow } from "@/features/settings/components/shared/settings-row";
import { useBattlePanelStore } from "@/store/battle-panel.store";

export function PvpMarkerSettings({ surface }: { surface: "map" | "who" }) {
  const { t } = useTranslation("settings", { keyPrefix: "battlePanel" });
  const { pvp, updatePvp } = useBattlePanelStore();
  const enabled = surface === "map" ? "mapEnabled" : "whoEnabled";
  const icons = surface === "map" ? "mapIcons" : "whoIcons";

  return (
    <>
      <SettingsRow htmlFor={enabled} label={t(enabled)}>
        <Switch
          id={enabled}
          checked={pvp[enabled]}
          onCheckedChange={(value) => updatePvp({ [enabled]: value })}
        />
      </SettingsRow>
      {pvp[enabled] && (
        <SettingsRow layout="stacked" label={t(icons)}>
          <ToggleGroup
            multiple
            size="sm"
            variant="outline"
            aria-label={t(icons)}
            value={[...pvp[icons]]}
            onValueChange={(values: (typeof PVP_ICON_TYPES)[number][]) =>
              updatePvp({ [icons]: values })
            }
            className="ll:flex-wrap"
          >
            {PVP_ICON_TYPES.map((key) => {
              const icon = pvpIcons[key];

              return (
                <ToggleGroupItem
                  key={key}
                  value={key}
                  aria-label={t("icons." + key)}
                  title={t("icons." + key)}
                >
                  <svg
                    aria-hidden="true"
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke={icon.color}
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d={icon.path} />
                  </svg>
                  {t("tiers." + key)}
                </ToggleGroupItem>
              );
            })}
          </ToggleGroup>
        </SettingsRow>
      )}
    </>
  );
}
