import { useRef, type ClipboardEvent, type KeyboardEvent } from "react";
import { Schema } from "effect";
import { useTranslation } from "@/i18n/translation";
import { AddHeroSightingDtoState } from "@lootlog/client/main";
import { getApiErrorStringField } from "@lootlog/client/transport";
import {
  collectKnownHeroes,
  getHeroSightingKey,
  parseHeroDetectorMessage,
  suggestKnownHeroes,
  type KnownHero,
} from "@lootlog/domain/hero-sightings";
import { getShortnameByProf } from "@lootlog/domain/profession";
import { useAddHeroSighting } from "@/features/hero-sightings/hooks/use-add-hero-sighting";
import { useAddHeroSightingTargets } from "@/features/hero-sightings/hooks/use-add-hero-sighting-targets";
import { useLoadedHeroSightings } from "@/hooks/api/use-hero-sightings";
import { useLoadedTimers } from "@/hooks/api/use-timers";
import { useSchemaForm } from "@/hooks/ui/use-schema-form";
import { useSuggestionList } from "@/hooks/ui/use-suggestion-list";
import { showRuntimeMessage } from "@/lib/margonem-runtime/adapters/legacy-ui-runtime-adapter";

const MAX_HERO_NAME_LENGTH = 100;

export const MIN_HERO_LEVEL = 1;

export const MAX_HERO_LEVEL = 500;

const MAX_HERO_MAP_NAME_LENGTH = 200;

const FormSchema = Schema.Struct({
  name: Schema.String,
  lvl: Schema.String,
  mapName: Schema.String,
});

type FormValues = typeof FormSchema.Type;

type FormTranslation = (
  key:
    | "addForm.validation.nameRequired"
    | "addForm.validation.nameMax"
    | "addForm.validation.lvlRange"
    | "addForm.validation.mapRequired"
    | "addForm.validation.mapMax",
  options?: { min?: number; max?: number },
) => string;

const validateForm = (
  data: FormValues,
  t: FormTranslation,
): Schema.FilterIssue[] => {
  const issues: Schema.FilterIssue[] = [];
  const name = data.name.trim();
  const mapName = data.mapName.trim();
  const level = Number(data.lvl);

  if (name.length === 0) {
    issues.push({
      path: ["name"],
      issue: t("addForm.validation.nameRequired"),
    });
  } else if (name.length > MAX_HERO_NAME_LENGTH) {
    issues.push({
      path: ["name"],
      issue: t("addForm.validation.nameMax", { max: MAX_HERO_NAME_LENGTH }),
    });
  }

  if (
    data.lvl.trim() === "" ||
    !Number.isInteger(level) ||
    level < MIN_HERO_LEVEL ||
    level > MAX_HERO_LEVEL
  ) {
    issues.push({
      path: ["lvl"],
      issue: t("addForm.validation.lvlRange", {
        min: MIN_HERO_LEVEL,
        max: MAX_HERO_LEVEL,
      }),
    });
  }

  if (mapName.length === 0) {
    issues.push({
      path: ["mapName"],
      issue: t("addForm.validation.mapRequired"),
    });
  } else if (mapName.length > MAX_HERO_MAP_NAME_LENGTH) {
    issues.push({
      path: ["mapName"],
      issue: t("addForm.validation.mapMax", { max: MAX_HERO_MAP_NAME_LENGTH }),
    });
  }

  return issues;
};

const createValidatedFormSchema = (t: FormTranslation) =>
  Schema.toStandardSchemaV1(
    FormSchema.check(Schema.makeFilter((data) => validateForm(data, t))),
  );

const INITIAL_VALUES: FormValues = { name: "", lvl: "", mapName: "" };

export type AddHeroSightingFormProps = {
  world: string;
  onClose: () => void;
};

export function useAddHeroSightingForm({
  world,
  onClose,
}: AddHeroSightingFormProps) {
  const { t } = useTranslation("heroSightings");
  const { mutate: addHeroSighting, isPending } = useAddHeroSighting();
  const { targets, status: targetsStatus } = useAddHeroSightingTargets();

  const knownHeroRef = useRef<
    | (Pick<KnownHero, "key" | "prof"> & { state?: AddHeroSightingDtoState })
    | null
  >(null);

  const { values, errors, field, setValues, handleSubmit } = useSchemaForm({
    schema: createValidatedFormSchema(t),
    initialValues: INITIAL_VALUES,
  });

  const knownHeroes = collectKnownHeroes(
    useLoadedHeroSightings([world]),
    useLoadedTimers(world) ?? [],
  );

  const suggestedHeroes = suggestKnownHeroes(knownHeroes, values.name);
  const suggestions = useSuggestionList(suggestedHeroes);

  const fillFields = (
    hero: Omit<KnownHero, "key">,
    detection?: { mapName: string; state: AddHeroSightingDtoState },
  ) => {
    setValues(
      {
        name: hero.name,
        lvl: String(hero.lvl),
        ...(detection && { mapName: detection.mapName }),
      },
      { validate: true },
    );
    knownHeroRef.current = {
      key: getHeroSightingKey(hero.name),
      prof: hero.prof,
      ...(detection && { state: detection.state }),
    };
    suggestions.close();
  };

  const fillHero = (hero: Omit<KnownHero, "key">) => fillFields(hero);

  const handleNamePaste = (event: ClipboardEvent<HTMLInputElement>) => {
    const detection = parseHeroDetectorMessage(
      event.clipboardData.getData("text"),
    );

    if (!detection) return;
    event.preventDefault();
    fillFields(
      {
        name: detection.heroName,
        lvl: detection.heroLvl,
        prof: detection.heroProf
          ? getShortnameByProf(detection.heroProf)
          : undefined,
      },
      detection,
    );
  };

  const handleNameKeyDown = (event: KeyboardEvent<HTMLInputElement>) =>
    suggestions.handleKeyDown(event, fillHero);

  const onSubmit = (data: FormValues) => {
    if (targets.length === 0) return;
    const name = data.name.trim();

    const knownHero =
      knownHeroRef.current?.key === getHeroSightingKey(name)
        ? knownHeroRef.current
        : null;

    const prof = knownHero?.prof;

    addHeroSighting(
      {
        guildIds: targets.map((target) => target.guildId),
        sighting: {
          world,
          hero: { name, lvl: Number(data.lvl), ...(prof && { prof }) },
          state: knownHero?.state ?? AddHeroSightingDtoState.SPAWNING,
          mapName: data.mapName.trim(),
        },
      },
      {
        onSuccess: ({ failures }) => {
          if (failures.length === 0) {
            onClose();

            return;
          }

          const isLevelHidden = failures.some(
            (failure) =>
              getApiErrorStringField(failure, "code") ===
              "HERO_SIGHTING_LEVEL_NOT_VISIBLE",
          );

          showRuntimeMessage(
            t(
              isLevelHidden
                ? "messages.addLevelNotVisible"
                : "messages.addFailed",
              { name },
            ),
          );
        },
      },
    );
  };

  return {
    t,
    isPending,
    targets,
    targetsStatus,
    field,
    errors,
    suggestedHeroes,
    suggestions,
    fillHero,
    handleNamePaste,
    handleNameKeyDown,
    handleSubmit,
    onSubmit,
  };
}
