import { Input } from "@lootlog/ui/components/input";
import { Label } from "@lootlog/ui/components/label";
import { useTranslation } from "react-i18next";

type GuildDocItemIdFieldProps = {
  value: string;
  invalid: boolean;
  onChange: (value: string) => void;
};

export const GuildDocItemIdField = ({
  value,
  invalid,
  onChange,
}: GuildDocItemIdFieldProps) => {
  const { t } = useTranslation();

  return (
    <div className="space-y-2">
      <Label htmlFor="guild-doc-item-id">{t("docs.itemDialog.itemId")}</Label>
      <Input
        id="guild-doc-item-id"
        name="guild-doc-item-id"
        autoComplete="off"
        spellCheck={false}
        className="font-mono"
        value={value}
        placeholder="ITEM#…"
        aria-invalid={invalid}
        aria-describedby="guild-doc-item-id-hint"
        onChange={(event) => onChange(event.target.value)}
      />
      <p
        id="guild-doc-item-id-hint"
        className={
          invalid ? "text-xs text-destructive" : "text-xs text-muted-foreground"
        }
      >
        {invalid
          ? t("docs.itemDialog.itemIdInvalid")
          : t("docs.itemDialog.itemIdHint")}
      </p>
    </div>
  );
};
