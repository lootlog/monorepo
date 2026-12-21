import { SettingsRow } from "@/features/settings/components/shared/settings-row";
import { SettingsSection } from "@/features/settings/components/shared/settings-section";
import { Switch } from "@/components/ui/switch";
import { useSettingField } from "@/lib/settings-persistence/use-setting-field";
import { getFixedT } from "@/i18n/translation";

const t = getFixedT();

export const DetectorCharacterAutoSendSection = () => {
  const { value, setValue } = useSettingField(
    "gameData.detectorAutoSendEnabled",
  );

  return (
    <SettingsSection title={t("settings.detector.characterTitle")}>
      <SettingsRow
        controlId="detector-character-auto-send"
        htmlFor="detector-character-auto-send"
        label={t("settings.detector.characterAutoSend.label")}
        description={t("settings.detector.characterAutoSend.description")}
      >
        <Switch
          id="detector-character-auto-send"
          checked={value}
          onCheckedChange={(checked) => setValue(checked)}
        />
      </SettingsRow>
    </SettingsSection>
  );
};
