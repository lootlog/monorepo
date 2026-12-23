import { FieldError } from "@lootlog/ui/components/field";
import { Input } from "@lootlog/ui/components/input";
import { Label } from "@lootlog/ui/components/label";
import { useId } from "react";
import type { FieldErrors, UseFormRegister } from "react-hook-form";
import { useTranslation } from "react-i18next";

export type HeroIdentity = {
  npcId: string;
  npcName: string;
};

export function HeroIdentityFields({
  register,
  errors,
  idRequired,
}: {
  register: UseFormRegister<HeroIdentity>;
  errors: FieldErrors<HeroIdentity>;
  idRequired: boolean;
}) {
  const { t } = useTranslation();
  const npcIdInputId = useId();
  const npcNameInputId = useId();

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="space-y-2">
        <Label htmlFor={npcIdInputId}>
          {t("events.createDialog.heroIdLabel")}
        </Label>
        <Input
          id={npcIdInputId}
          type="number"
          placeholder={t("events.createDialog.heroIdPlaceholder")}
          min={1}
          aria-invalid={Boolean(errors.npcId)}
          aria-describedby={errors.npcId ? `${npcIdInputId}-error` : undefined}
          {...register("npcId", {
            validate: (value) =>
              value === ""
                ? !idRequired
                : Number.isSafeInteger(Number(value)) && Number(value) > 0,
          })}
          className="font-mono"
        />
        {errors.npcId && (
          <FieldError id={`${npcIdInputId}-error`}>
            {t("events.heroes.idInvalid")}
          </FieldError>
        )}
      </div>
      <div className="space-y-2">
        <Label htmlFor={npcNameInputId}>
          {t("events.createDialog.heroNameLabel")}
        </Label>
        <Input
          id={npcNameInputId}
          placeholder={t("events.createDialog.heroNamePlaceholder")}
          aria-invalid={Boolean(errors.npcName)}
          aria-describedby={
            errors.npcName ? `${npcNameInputId}-error` : undefined
          }
          {...register("npcName", {
            validate: (value) => Boolean(value.trim()),
          })}
        />
        {errors.npcName && (
          <FieldError id={`${npcNameInputId}-error`}>
            {t("events.heroes.nameRequired")}
          </FieldError>
        )}
      </div>
    </div>
  );
}
