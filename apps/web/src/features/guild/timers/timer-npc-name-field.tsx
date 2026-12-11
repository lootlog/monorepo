import type { SearchTimersNpcResponseDtoOutput } from "@lootlog/client/main";
import { formatLevel } from "@lootlog/domain/profession";
import {
  Combobox,
  ComboboxContent,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@lootlog/ui/components/combobox";
import { MANUAL_TIMER_NAME_MAX_LENGTH } from "@lootlog/domain/manual-timers";
import type { ComponentProps } from "react";

type TimerNpcNameFieldProps = Pick<
  ComponentProps<typeof ComboboxInput>,
  "id" | "aria-describedby" | "aria-invalid" | "placeholder" | "onBlur"
> & {
  value: string;
  npcs: readonly SearchTimersNpcResponseDtoOutput[];
  suggestionsLabel: string;
  onChange: (name: string) => void;
  onPickNpc: (npc: SearchTimersNpcResponseDtoOutput) => void;
};

export const TimerNpcNameField = ({
  value,
  npcs,
  suggestionsLabel,
  onChange,
  onPickNpc,
  ...inputProps
}: TimerNpcNameFieldProps) => (
  <Combobox
    items={npcs}
    filteredItems={npcs}
    value={null}
    inputValue={value}
    itemToStringLabel={(npc: SearchTimersNpcResponseDtoOutput) => npc.name}
    onInputValueChange={(nextValue, details) => {
      if (details.reason === "input-change") onChange(nextValue);
    }}
    onValueChange={(npc) => {
      if (npc) onPickNpc(npc);
    }}
  >
    <ComboboxInput
      {...inputProps}
      showTrigger={false}
      autoComplete="off"
      maxLength={MANUAL_TIMER_NAME_MAX_LENGTH}
      className="w-full"
    />
    {npcs.length > 0 && (
      <ComboboxContent>
        <ComboboxList aria-label={suggestionsLabel}>
          {npcs.map((npc) => (
            <ComboboxItem key={npc.npcId} value={npc}>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate">{npc.name}</span>
                {npc.location && (
                  <span className="truncate text-xs text-muted-foreground">
                    {npc.location}
                  </span>
                )}
              </span>
              <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                {formatLevel(npc.lvl, npc.prof)}
              </span>
            </ComboboxItem>
          ))}
        </ComboboxList>
      </ComboboxContent>
    )}
  </Combobox>
);
