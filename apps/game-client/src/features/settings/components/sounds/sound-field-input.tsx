import { NpcTypeChip } from "@/features/settings/components/shared/npc-type-chip";
import { IconButton } from "@/components/ui/icon-button";
import { SettingsRow } from "@/features/settings/components/shared/settings-row";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Play } from "lucide-react";
import type { FC } from "react";
import { useTranslation } from "@/i18n/translation";

interface SoundFieldInputProps {
  category: string;
  fieldKey: string;
  label: string;
  soundUrl: string;
  placeholder?: string;
  error?: string;
  onSoundUrlChange: (value: string) => void;
  onPlaySound: () => void;
  enabled?: {
    checked: boolean;
    label: string;
    onCheckedChange: (checked: boolean) => void;
  };
}

const NON_NPC_FIELD_KEYS = new Set(["message"]);

export const SoundFieldInput: FC<SoundFieldInputProps> = ({
  category,
  fieldKey,
  label,
  soundUrl,
  placeholder,
  error,
  onSoundUrlChange,
  onPlaySound,
  enabled,
}) => {
  const { t } = useTranslation();
  const inputId = `sound-url-${category}-${fieldKey}`;

  return (
    <SettingsRow
      htmlFor={inputId}
      label={
        NON_NPC_FIELD_KEYS.has(fieldKey) ? (
          label
        ) : (
          <NpcTypeChip npcType={fieldKey}>{label}</NpcTypeChip>
        )
      }
      description={
        error ? <span className="ll:text-destructive">{error}</span> : undefined
      }
      control="wide"
      controlClassName="ll:gap-1"
    >
      {enabled ? (
        <Switch
          aria-label={enabled.label}
          checked={enabled.checked}
          onCheckedChange={enabled.onCheckedChange}
        />
      ) : null}
      <Input
        id={inputId}
        type="url"
        placeholder={placeholder}
        defaultValue={soundUrl}
        aria-invalid={error ? true : undefined}
        onChange={(event) => onSoundUrlChange(event.target.value)}
        className={
          error
            ? "ll:border-destructive ll:focus-visible:ring-destructive"
            : undefined
        }
      />
      <IconButton label={t("common:actions.playSound")} onClick={onPlaySound}>
        <Play aria-hidden />
      </IconButton>
    </SettingsRow>
  );
};
