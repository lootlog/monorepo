import { NpcTypeChip } from "@/features/settings/components/shared/npc-type-chip";
import {
  SettingsMatrix,
  type SettingsMatrixColumn,
} from "@/features/settings/components/shared/settings-matrix";
import { SettingsMatrixRow } from "@/features/settings/components/shared/settings-matrix-row";
import { SettingsSection } from "@/features/settings/components/shared/settings-section";
import { SettingsTabLayout } from "@/features/settings/components/shared/settings-tab-layout";
import { Switch } from "@/components/ui/switch";
import { DetectorCharacterAutoSendSection } from "@/features/settings/components/detector/detector-character-auto-send-section";
import { DetectorRoutingSection } from "@/features/settings/components/detector/detector-routing-section";
import { useDetectorTypesForm } from "@/features/settings/components/detector/use-detector-types-form";
import { NpcType } from "@/api/npcs.api";
import type { DetectorNpcType } from "@lootlog/schema/account-preferences";
import { AppWindow, Highlighter, Radar, Send, Volume2 } from "lucide-react";
import { useTranslation } from "@/i18n/translation";

const COLUMNS = [
  { key: "detect", icon: Radar, primary: true },
  { key: "autoSend", icon: Send },
  { key: "notifyWindow", icon: AppWindow },
  { key: "highlight", icon: Highlighter },
  { key: "notifySound", icon: Volume2 },
] as const;

export const DetectorSettingsTab = () => {
  const { t } = useTranslation();
  const { setSwitch, setSwitchForAll, types } = useDetectorTypesForm();

  const categories: Array<{ label: string; key: DetectorNpcType }> = [
    { label: t("npcType:ELITE2"), key: NpcType.ELITE2 },
    { label: t("npcType:HERO"), key: NpcType.HERO },
    { label: t("npcType:EVENT_HERO"), key: NpcType.EVENT_HERO },
    { label: t("npcType:COLOSSUS"), key: NpcType.COLOSSUS },
    { label: t("npcType:TITAN"), key: NpcType.TITAN },
    { label: t("npcType:HERO_TRACKER"), key: NpcType.HERO_TRACKER },
  ];

  const columns: SettingsMatrixColumn[] = COLUMNS.map((column) => {
    const editableTypes = categories.flatMap((category) => {
      const type = types[category.key];

      return column.key === "detect" || type.detect ? [type] : [];
    });

    return {
      key: column.key,
      icon: column.icon,
      primary: "primary" in column,
      label: t(`settings.detector.toggles.${column.key}`),
      description: t(`settings.detector.toggles.${column.key}Description`),
      bulk: {
        checked:
          editableTypes.length > 0 &&
          editableTypes.every((type) => type[column.key]),
        onChange: (checked: boolean) => setSwitchForAll(column.key, checked),
      },
    };
  });

  return (
    <SettingsTabLayout>
      <DetectorCharacterAutoSendSection />
      <SettingsSection
        controlId="detector-types"
        title={t("settings.detector.typesTitle")}
        description={t("settings.detector.description")}
      >
        <SettingsMatrix
          label={t("settings.detector.typesTitle")}
          rowHeader={t("settings.detector.categoryHeader")}
          columns={columns}
          className="ll:mt-2"
        >
          {categories.map((category) => {
            const enabled = types[category.key].detect;

            return (
              <SettingsMatrixRow
                key={category.key}
                dimmed={!enabled}
                title={
                  <NpcTypeChip npcType={category.key}>
                    {category.label}
                  </NpcTypeChip>
                }
                cells={COLUMNS.map((column) => {
                  const isDisabled = column.key !== "detect" && !enabled;

                  return (
                    <Switch
                      key={column.key}
                      id={`${category.key}-${column.key}`}
                      aria-label={t("settings.detector.cellLabel", {
                        category: category.label,
                        setting: t(`settings.detector.toggles.${column.key}`),
                      })}
                      checked={types[category.key][column.key]}
                      disabled={isDisabled}
                      onCheckedChange={(checked) =>
                        setSwitch(category.key, column.key, checked)
                      }
                    />
                  );
                })}
              />
            );
          })}
        </SettingsMatrix>
      </SettingsSection>
      <DetectorRoutingSection />
    </SettingsTabLayout>
  );
};
