import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@lootlog/ui/components/button";
import { Input } from "@lootlog/ui/components/input";
import { Label } from "@lootlog/ui/components/label";
import { upperFirst } from "es-toolkit";
import { EventSelect } from "../shared/event-select";

const OTHER_WORLD = "__other";

type WorldFieldProps = {
  worlds: string[];
  value: string;
  onChange: (world: string) => void;
  disabled: boolean;
  invalid: boolean;
  errorId: string;
};

export function WorldField({
  worlds,
  value,
  onChange,
  disabled,
  invalid,
  errorId,
}: WorldFieldProps) {
  const { t } = useTranslation();
  const id = useId();
  const [typing, setTyping] = useState(false);

  if (worlds.length && !typing) {
    const options = worlds.includes(value) ? worlds : [value, ...worlds];

    return (
      <EventSelect
        label={t("events.createDialog.worldLabel")}
        disabled={disabled}
        errorId={invalid ? errorId : undefined}
        value={value}
        values={[...options, OTHER_WORLD]}
        onChange={(world) => {
          if (world === OTHER_WORLD) {
            setTyping(true);
            onChange("");
          } else onChange(world);
        }}
        describe={(world) => {
          if (world === OTHER_WORLD) return t("events.createDialog.otherWorld");

          return upperFirst(world) || t("events.createDialog.chooseWorld");
        }}
      />
    );
  }

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{t("events.createDialog.worldLabel")}</Label>
      <div className="flex gap-2">
        <Input
          id={id}
          disabled={disabled}
          aria-invalid={invalid}
          aria-describedby={invalid ? errorId : undefined}
          value={value}
          placeholder={t("events.createDialog.worldPlaceholder")}
          onChange={(event) => onChange(event.target.value)}
        />
        {worlds.length > 0 && !disabled && (
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setTyping(false);
              onChange("");
            }}
          >
            {t("events.createDialog.worldList")}
          </Button>
        )}
      </div>
    </div>
  );
}
