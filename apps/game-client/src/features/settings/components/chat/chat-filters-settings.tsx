import { NpcTypeChip } from "@/features/settings/components/shared/npc-type-chip";
import { SettingsRow } from "@/features/settings/components/shared/settings-row";
import { SettingsSection } from "@/features/settings/components/shared/settings-section";
import { SettingsTabLayout } from "@/features/settings/components/shared/settings-tab-layout";
import { Switch } from "@/components/ui/switch";
import {
  CHAT_NPC_TYPES,
  useHiddenNpcTypes,
} from "@/features/chat/hooks/use-hidden-npc-types";
import { useSettingField } from "@/lib/settings-persistence/use-setting-field";
import { useTranslation } from "@/i18n/translation";

export const ChatFiltersSettings = () => {
  const { t } = useTranslation();
  const { hiddenNpcTypes, ready, setNpcTypeVisible } = useHiddenNpcTypes();

  const showAnnouncements = useSettingField(
    "chat.showOrganizationAnnouncements",
  );

  return (
    <SettingsTabLayout>
      <SettingsSection
        controlId="chat-npc-message-types"
        title={t("settings.chatFilters.npcMessages.title")}
        description={t("settings.chatFilters.npcMessages.description")}
      >
        {CHAT_NPC_TYPES.map((npcType) => {
          const label = t(`npcType:${npcType}`);
          const controlId = `chat-npc-message-type-${npcType.toLowerCase()}`;

          return (
            <SettingsRow
              key={npcType}
              htmlFor={controlId}
              className="ll:py-2"
              labelClassName="ll:font-semibold"
              label={<NpcTypeChip npcType={npcType}>{label}</NpcTypeChip>}
            >
              <Switch
                id={controlId}
                checked={!hiddenNpcTypes.has(npcType)}
                disabled={!ready}
                onCheckedChange={(checked) =>
                  setNpcTypeVisible(npcType, checked)
                }
              />
            </SettingsRow>
          );
        })}
      </SettingsSection>
      <SettingsSection
        controlId="chat-organization-announcements"
        title={t("settings.chatFilters.organizationAnnouncements.title")}
        description={t(
          "settings.chatFilters.organizationAnnouncements.description",
        )}
      >
        <SettingsRow
          htmlFor="chat-organization-announcements-toggle"
          settingKeys={["chat.showOrganizationAnnouncements"]}
          label={t("settings.chatFilters.organizationAnnouncements.label")}
        >
          <Switch
            id="chat-organization-announcements-toggle"
            checked={showAnnouncements.value}
            disabled={!showAnnouncements.ready}
            onCheckedChange={(checked) => showAnnouncements.setValue(checked)}
          />
        </SettingsRow>
      </SettingsSection>
    </SettingsTabLayout>
  );
};
