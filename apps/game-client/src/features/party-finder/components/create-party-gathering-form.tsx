import { showRuntimeMessage } from "@/lib/margonem-runtime/adapters/legacy-ui-runtime-adapter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { formFieldLabelClassName } from "@/components/ui/form-field";
import { FormFieldError } from "@/components/form-field-error";
import { WindowFooter } from "@/components/draggable-window/window-footer";
import { GuildTargetSelect } from "@/components/guild-target-select";
import { useGuildTargets } from "@/hooks/use-guild-targets";
import { useSchemaForm } from "@/hooks/ui/use-schema-form";
import { getCreatePartyGatheringErrorMessage } from "@/features/party-finder/get-create-party-gathering-error-message";
import { usePartyGatheringOrchestration } from "@/features/party-finder/hooks/use-party-gathering-orchestration";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { Schema } from "effect";
import { useGameStore } from "@/store/game.store";

const MIN_PARTY_LEVEL = 1;

const MAX_PARTY_LEVEL = 500;

const MAX_DESCRIPTION_LENGTH = 200;

const LevelInput = Schema.Union([
  Schema.Literal(""),
  Schema.FiniteFromString.check(
    Schema.isBetween({ minimum: MIN_PARTY_LEVEL, maximum: MAX_PARTY_LEVEL }),
  ),
]);

const FormSchema = Schema.Struct({
  description: Schema.optional(
    Schema.String.check(Schema.isMaxLength(MAX_DESCRIPTION_LENGTH)),
  ),
  minLvl: Schema.optional(LevelInput),
  maxLvl: Schema.optional(LevelInput),
});

const createValidatedFormSchema = (t: TFunction<"partyFinder">) =>
  Schema.toStandardSchemaV1(
    FormSchema.check(
      Schema.makeFilter(({ minLvl, maxLvl }) =>
        !minLvl || !maxLvl || minLvl <= maxLvl
          ? undefined
          : {
              path: ["minLvl"],
              issue: t("form.validation.minGreaterThanMax"),
            },
      ),
    ),
  );

type FormData = typeof FormSchema.Type;

const INITIAL_VALUES: typeof FormSchema.Encoded = {
  description: "",
  minLvl: "",
  maxLvl: "",
};

export const CreatePartyGatheringForm = () => {
  const formId = useId();
  const { t } = useTranslation("partyFinder");
  const [selectedGuildId, setSelectedGuildId] = useState<string>();

  const [targetGuildId] = useGuildTargets(
    selectedGuildId ? [selectedGuildId] : [],
  );

  const { isCreatingPartyGathering, startPartyGathering } =
    usePartyGatheringOrchestration();

  const { errors, field, handleSubmit, reset } = useSchemaForm({
    schema: createValidatedFormSchema(t),
    initialValues: INITIAL_VALUES,
  });

  const onSubmit = async (data: FormData) => {
    if (!targetGuildId) {
      showRuntimeMessage(t("form.selectGuild"));

      return;
    }

    const world = useGameStore.getState().game?.world ?? "unknown";

    try {
      await startPartyGathering({
        guildId: targetGuildId,
        world,
        description: data.description || undefined,
        minLvl: data.minLvl ? Number(data.minLvl) : undefined,
        maxLvl: data.maxLvl ? Number(data.maxLvl) : undefined,
        closeCreateWindow: true,
      });
      reset();
    } catch (error) {
      showRuntimeMessage(getCreatePartyGatheringErrorMessage(error));
    }
  };

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="ll:flex ll:h-full ll:w-full ll:flex-col"
    >
      <ScrollArea className="ll:min-h-0 ll:w-full ll:flex-1">
        <div className="ll:flex ll:w-full ll:flex-col ll:gap-2 ll:px-3 ll:py-2">
          <div className="ll:w-full">
            <Label
              htmlFor={`${formId}-guild`}
              className={formFieldLabelClassName}
            >
              {t("form.guildLabel")}
            </Label>
            <GuildTargetSelect
              id={`${formId}-guild`}
              value={targetGuildId}
              onValueChange={setSelectedGuildId}
              className="ll:w-full"
            />
          </div>

          <div className="ll:w-full">
            <Label
              htmlFor={`${formId}-description`}
              className={formFieldLabelClassName}
            >
              {t("form.descriptionLabel")}
            </Label>
            <Input
              id={`${formId}-description`}
              {...field("description")}
              placeholder={t("form.descriptionPlaceholder")}
              maxLength={MAX_DESCRIPTION_LENGTH}
            />
            <FormFieldError message={errors.description} />
          </div>

          <div className="ll:grid ll:w-full ll:grid-cols-2 ll:gap-2">
            <div className="ll:min-w-0">
              <Label
                htmlFor={`${formId}-minLvl`}
                className={formFieldLabelClassName}
              >
                {t("form.minLvlLabel")}
              </Label>
              <Input
                id={`${formId}-minLvl`}
                {...field("minLvl")}
                type="number"
                min={MIN_PARTY_LEVEL}
                max={MAX_PARTY_LEVEL}
                placeholder={String(MIN_PARTY_LEVEL)}
              />
              <FormFieldError message={errors.minLvl} />
            </div>
            <div className="ll:min-w-0">
              <Label
                htmlFor={`${formId}-maxLvl`}
                className={formFieldLabelClassName}
              >
                {t("form.maxLvlLabel")}
              </Label>
              <Input
                id={`${formId}-maxLvl`}
                {...field("maxLvl")}
                type="number"
                min={MIN_PARTY_LEVEL}
                max={MAX_PARTY_LEVEL}
                placeholder={String(MAX_PARTY_LEVEL)}
              />
              <FormFieldError message={errors.maxLvl} />
            </div>
          </div>
        </div>
      </ScrollArea>

      <WindowFooter rowClassName="ll:justify-end">
        <Button
          variant="secondary"
          size="xs"
          type="submit"
          loading={isCreatingPartyGathering}
        >
          {t("form.submit")}
        </Button>
      </WindowFooter>
    </form>
  );
};
