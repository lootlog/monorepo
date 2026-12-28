import { useChatAppearanceDraft } from "./use-chat-appearance-draft";
import type { SettingsChoiceOption } from "@/features/settings/components/shared/settings-choice-card";
import { SettingsChoiceCards } from "@/features/settings/components/shared/settings-choice-cards";
import { SettingsRow } from "@/features/settings/components/shared/settings-row";
import { SettingsSection } from "@/features/settings/components/shared/settings-section";
import { SettingsSliderField } from "@/features/settings/components/shared/settings-slider-field";
import { SettingsTabLayout } from "@/features/settings/components/shared/settings-tab-layout";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useGlobalChatStore } from "@/store/global-chat.store";
import { useSettingsStore } from "@/store/settings.store";
import {
  CHAT_FONT_SCALE_MAX_PERCENT,
  CHAT_FONT_SCALE_MIN_PERCENT,
  CHAT_MESSAGE_GAP_MAX_PX,
  CHAT_MESSAGE_GAP_MIN_PX,
  type ChatNpcLayout,
} from "@lootlog/schema/chat-appearance";
import { getChatAppearancePreset } from "@lootlog/domain/chat-appearance";
import { getFixedT } from "@/i18n/translation";
import { SettingsHelpPopover } from "../shared/settings-help-popover";

const t = getFixedT();

const METADATA_KEYS = [
  "showTimestamp",
  "showGuildLabel",
  "showNpcAvatar",
  "showNpcLevel",
  "showNpcLocationAndCoordinates",
] as const;

type ChatPresetChoice = "readable" | "compact";

export const ChatAppearanceSettingsForm = () => {
  const previewEnabled = useGlobalChatStore((state) => state.previewEnabled);

  const setPreviewEnabled = useGlobalChatStore(
    (state) => state.setPreviewEnabled,
  );

  const allowWorldSelection = useSettingsStore(
    (state) => state.allowWorldSelection ?? false,
  );

  const { draft, updateDraft, commit, updateAndCommit, applyPreset } =
    useChatAppearanceDraft();

  const activePreset = getChatAppearancePreset(draft);

  const selectedPreset: ChatPresetChoice | null =
    activePreset === "custom" ? null : activePreset;

  const presetOptions: SettingsChoiceOption<ChatPresetChoice>[] = [
    {
      value: "readable",
      title: t("settings.chat.preset.readable"),
      description: t("settings.chat.preset.readableDescription"),
    },
    {
      value: "compact",
      title: t("settings.chat.preset.compact"),
      description: t("settings.chat.preset.compactDescription"),
    },
  ];

  const visibleMetadataKeys = allowWorldSelection
    ? METADATA_KEYS
    : METADATA_KEYS.filter((key) => key !== "showGuildLabel");

  return (
    <SettingsTabLayout>
      <SettingsSection
        controlId="chat-preset"
        title={t("settings.chat.preset.section")}
      >
        <SettingsChoiceCards
          id="chat-preset"
          label={t("settings.chat.preset.label")}
          options={presetOptions}
          value={selectedPreset}
          onChange={applyPreset}
        />
      </SettingsSection>

      <SettingsSection title={t("settings.chat.layout.section")}>
        <SettingsRow
          controlId="chat-npc-layout"
          label={
            <span className="ll:inline-flex ll:items-center">
              {t("settings.chat.npcLayout.label")}
              <SettingsHelpPopover
                description={t("settings.chat.npcLayout.description")}
                recommendation={t("settings.chat.npcLayout.recommendation")}
                example={t("settings.chat.npcLayout.example")}
              />
            </span>
          }
        >
          <ToggleGroup
            variant="outline"
            size="sm"
            spacing={0}
            value={[draft.npcLayout]}
            onValueChange={([npcLayout]: ChatNpcLayout[]) => {
              if (!npcLayout) return;
              updateAndCommit({ npcLayout });
            }}
          >
            <ToggleGroupItem value="tile">
              {t("settings.chat.npcLayout.tile")}
            </ToggleGroupItem>
            <ToggleGroupItem value="inline">
              {t("settings.chat.npcLayout.inline")}
            </ToggleGroupItem>
            <ToggleGroupItem value="text">
              {t("settings.chat.npcLayout.text")}
            </ToggleGroupItem>
          </ToggleGroup>
        </SettingsRow>
        <SettingsRow
          controlId="chat-font-scale"
          label={t("settings.chat.fontScale.label")}
          description={t("settings.chat.fontScale.description")}
          control="wide"
        >
          <SettingsSliderField
            id="chat-font-scale"
            aria-label={t("settings.chat.fontScale.label")}
            min={CHAT_FONT_SCALE_MIN_PERCENT}
            max={CHAT_FONT_SCALE_MAX_PERCENT}
            step={5}
            unit="%"
            value={draft.fontScalePercent}
            onValueChange={(fontScalePercent) =>
              updateDraft({ fontScalePercent })
            }
            onCommit={(fontScalePercent) => {
              commit({ fontScalePercent });
            }}
          />
        </SettingsRow>
        <SettingsRow
          controlId="chat-message-gap"
          label={t("settings.chat.messageGap.label")}
          control="wide"
        >
          <SettingsSliderField
            id="chat-message-gap"
            aria-label={t("settings.chat.messageGap.label")}
            min={CHAT_MESSAGE_GAP_MIN_PX}
            max={CHAT_MESSAGE_GAP_MAX_PX}
            unit="px"
            value={draft.messageGapPx}
            onValueChange={(messageGapPx) => updateDraft({ messageGapPx })}
            onCommit={(messageGapPx) => {
              commit({ messageGapPx });
            }}
          />
        </SettingsRow>
      </SettingsSection>

      <SettingsSection
        controlId="chat-metadata"
        title={t("settings.chat.metadata.title")}
      >
        {visibleMetadataKeys.map((key) => (
          <SettingsRow
            key={key}
            settingKeys={[`appearance.chat.${key}`]}
            htmlFor={`chat-metadata-${key}`}
            label={t(`settings.chat.metadata.${key}`)}
            description={
              key === "showGuildLabel"
                ? t("settings.chat.metadata.showGuildLabelDescription")
                : undefined
            }
          >
            <Switch
              id={`chat-metadata-${key}`}
              checked={draft[key]}
              onCheckedChange={(checked) => {
                updateAndCommit({ [key]: checked });
              }}
            />
          </SettingsRow>
        ))}
      </SettingsSection>

      <SettingsSection title={t("globalChat.window.title")}>
        <SettingsRow
          controlId="global-chat-preview"
          htmlFor="global-chat-preview"
          label={t("settings.chat.globalPreview.label")}
          description={t("settings.chat.globalPreview.description")}
        >
          <Switch
            id="global-chat-preview"
            checked={previewEnabled}
            onCheckedChange={setPreviewEnabled}
          />
        </SettingsRow>
      </SettingsSection>
    </SettingsTabLayout>
  );
};
