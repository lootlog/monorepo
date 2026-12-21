import {
  PVP_CLOSE_SECONDS,
  PVP_PERIODS,
} from "@lootlog/domain/settings-documents";
import { useGameStore } from "@/store/game.store";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { previewBattleSummary } from "@/store/battle-summary.store";
import { PvpMarkerSettings } from "./pvp-marker-settings";
import { SettingsRow } from "@/features/settings/components/shared/settings-row";
import { SettingsSection } from "@/features/settings/components/shared/settings-section";
import { SettingsTabLayout } from "@/features/settings/components/shared/settings-tab-layout";
import { Switch } from "@/components/ui/switch";
import { useBattlePanelStore } from "@/store/battle-panel.store";
import type { FC } from "react";
import { useTranslation } from "@/i18n/translation";

export const BattlePanelSettingsTab: FC = () => {
  const { isBattleCollectionEnabled, toggleBattleCollection, pvp, updatePvp } =
    useBattlePanelStore();

  const isNi = useGameStore((state) => state.game?.interface === "ni");
  const { t } = useTranslation("settings", { keyPrefix: "battlePanel" });

  return (
    <SettingsTabLayout>
      <SettingsSection title={t("dataCollectionTitle")}>
        <SettingsRow
          controlId="battle-data-collection"
          htmlFor="battle-collection-enabled"
          label={t("enableCollectionLabel")}
          description={t("enableCollectionDescription")}
        >
          <Switch
            checked={isBattleCollectionEnabled}
            onCheckedChange={() => {
              toggleBattleCollection();
            }}
            id="battle-collection-enabled"
          />
        </SettingsRow>
      </SettingsSection>

      <SettingsSection
        controlId="battle-summary-options"
        title={t("summaryTitle")}
        description={t("summaryDescription")}
        actions={
          <Button variant="outline" size="sm" onClick={previewBattleSummary}>
            {t("preview")}
          </Button>
        }
      >
        {(
          ["summaryEnabled", "expanded", "duels", "groups", "abyss"] as const
        ).map((key) => (
          <SettingsRow key={key} htmlFor={"pvp-" + key} label={t(key)}>
            <Switch
              id={"pvp-" + key}
              checked={pvp[key]}
              onCheckedChange={(value) => updatePvp({ [key]: value })}
            />
          </SettingsRow>
        ))}
        <SettingsRow label={t("close")} control="wide">
          <Select
            value={String(pvp.autoCloseSeconds)}
            onValueChange={(value) =>
              updatePvp({
                autoCloseSeconds:
                  PVP_CLOSE_SECONDS.find(
                    (seconds) => String(seconds) === value,
                  ) ?? pvp.autoCloseSeconds,
              })
            }
          >
            <SelectTrigger
              aria-label={t("close")}
              size="sm"
              className="ll:w-full"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PVP_CLOSE_SECONDS.map((seconds) => (
                <SelectItem key={seconds} value={String(seconds)}>
                  {seconds ? t("seconds", { seconds }) : t("never")}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </SettingsRow>
      </SettingsSection>
      <SettingsSection
        controlId="battle-record-options"
        title={t("recordTitle")}
        description={t("recordDescription")}
      >
        <SettingsRow label={t("period")} control="wide">
          <Select
            value={pvp.period}
            onValueChange={(value) =>
              updatePvp({
                period:
                  PVP_PERIODS.find((period) => period === value) ?? pvp.period,
              })
            }
          >
            <SelectTrigger
              aria-label={t("period")}
              size="sm"
              className="ll:w-full"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PVP_PERIODS.map((period) => (
                <SelectItem key={period} value={period}>
                  {t("periods." + period)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </SettingsRow>
        <SettingsRow
          htmlFor="pvp-tooltip"
          label={t("tooltipEnabled")}
          description={t("tooltipHint")}
        >
          <Switch
            id="pvp-tooltip"
            checked={pvp.tooltipEnabled}
            onCheckedChange={(tooltipEnabled) => updatePvp({ tooltipEnabled })}
          />
        </SettingsRow>
        <PvpMarkerSettings surface="map" />
        {isNi && <PvpMarkerSettings surface="who" />}
      </SettingsSection>
    </SettingsTabLayout>
  );
};
