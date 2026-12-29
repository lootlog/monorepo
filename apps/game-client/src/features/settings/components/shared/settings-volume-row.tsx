import { SettingsSliderField } from "./settings-slider-field";
import { IconButton } from "@/components/ui/icon-button";
import { cn } from "cn";
import { Volume2, VolumeX } from "lucide-react";
import { useState, type FC, type MouseEvent } from "react";

type SettingsVolumeControlProps = {
  label: string;
  muteLabel: string;
  unmuteLabel: string;
  volume: number;
  muted: boolean;
  onVolumeChange?: (volume: number) => void;
  onVolumeCommit: (volume: number) => void;
  onMuteToggle: (event: MouseEvent<HTMLButtonElement>) => void;
};

export const SettingsVolumeControl: FC<SettingsVolumeControlProps> = ({
  label,
  muteLabel,
  unmuteLabel,
  volume,
  muted,
  onVolumeChange,
  onVolumeCommit,
  onMuteToggle,
}) => {
  const toggleLabel = muted ? unmuteLabel : muteLabel;
  const [bumpKey, setBumpKey] = useState(0);

  return (
    <span className="ll:inline-flex ll:w-full ll:items-center ll:gap-2">
      <IconButton label={toggleLabel} active={muted} onClick={onMuteToggle}>
        <span
          key={bumpKey}
          aria-hidden
          className={cn(
            "ll:flex ll:items-center",
            bumpKey > 0 && "ll-icon-bump",
          )}
        >
          {muted ? (
            <VolumeX className="ll:size-4 ll:text-destructive" />
          ) : (
            <Volume2 className="ll:size-4" />
          )}
        </span>
      </IconButton>
      <SettingsSliderField
        aria-label={label}
        min={0}
        max={1}
        step={0.01}
        value={volume}
        formatValue={(value) => `${Math.round(value * 100)}%`}
        onValueChange={onVolumeChange}
        onCommit={(next) => {
          setBumpKey((key) => key + 1);
          onVolumeCommit(next);
        }}
      />
    </span>
  );
};
