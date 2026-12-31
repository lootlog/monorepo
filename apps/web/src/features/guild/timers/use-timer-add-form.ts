import { standardSchemaResolver } from "@hookform/resolvers/standard-schema";
import {
  useSearchNpcsWithTimerData,
  type SearchTimersNpcResponseDto,
} from "@lootlog/client/main";
import {
  buildManualTimerRequest,
  MANUAL_TIMER_NPC_TYPES,
  manualTimerDurationsFromRespawn,
  resolveManualTimerNpcType,
  validateManualTimerForm,
} from "@lootlog/domain/manual-timers";
import { useDebounce } from "@lootlog/ui/hooks/use-debounce";
import { Schema } from "effect";
import type { TFunction } from "i18next";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useGuildWorldScope } from "@/hooks/context/use-guild-world-scope";
import { useCreateManualTimer } from "./use-timer-mutations";

const NPC_SEARCH_MIN_LENGTH = 2;

const FormSchema = Schema.Struct({
  world: Schema.String,
  name: Schema.String,
  lvl: Schema.String,
  type: Schema.Literals([...MANUAL_TIMER_NPC_TYPES, ""]),
  minDuration: Schema.String,
  maxDuration: Schema.String,
  startDate: Schema.String,
  endDate: Schema.String,
  useDates: Schema.Boolean,
});

type TimerAddFormValues = typeof FormSchema.Type;

const DEFAULT_VALUES: TimerAddFormValues = {
  world: "",
  name: "",
  lvl: "",
  type: "",
  minDuration: "",
  maxDuration: "",
  startDate: "",
  endDate: "",
  useDates: false,
};

const createResolver = (t: TFunction, asksForWorld: boolean) =>
  standardSchemaResolver(
    Schema.toStandardSchemaV1(
      FormSchema.check(
        Schema.makeFilter((values) => [
          ...(asksForWorld && values.world === ""
            ? [
                {
                  path: ["world"],
                  issue: t("timers.add.validation.worldRequired"),
                },
              ]
            : []),
          ...validateManualTimerForm(values).map(({ field, code, params }) => ({
            path: [field],
            issue: t(`timers.add.validation.${code}`, params),
          })),
        ]),
      ),
    ),
  );

export const useTimerAddForm = (onClose: () => void) => {
  const { t } = useTranslation();
  const { guildId, world, worlds } = useGuildWorldScope();

  const [pickedNpc, setPickedNpc] = useState<SearchTimersNpcResponseDto | null>(
    null,
  );

  const form = useForm<TimerAddFormValues>({
    resolver: createResolver(t, world === null),
    defaultValues: DEFAULT_VALUES,
  });

  const [chosenWorld, name, usesDates] = useWatch({
    control: form.control,
    name: ["world", "name", "useDates"],
  });

  const targetWorld = world ?? chosenWorld;
  const search = useDebounce(name.trim(), 300);

  const npcSearch = useSearchNpcsWithTimerData(
    { guildId: guildId ?? "" },
    { world: targetWorld, search, limit: 10 },
    {
      query: {
        enabled:
          Boolean(guildId) &&
          targetWorld !== "" &&
          search.length >= NPC_SEARCH_MIN_LENGTH &&
          search !== pickedNpc?.name,
        staleTime: 60_000,
      },
    },
  );

  const close = () => {
    onClose();
    form.reset(DEFAULT_VALUES);
    setPickedNpc(null);
  };

  const { mutate, isPending } = useCreateManualTimer();

  const pickNpc = (npc: SearchTimersNpcResponseDto) => {
    setPickedNpc(npc);
    form.reset(
      {
        ...form.getValues(),
        name: npc.name,
        lvl: npc.lvl > 0 ? String(npc.lvl) : "",
        type: resolveManualTimerNpcType(npc.type),
        ...manualTimerDurationsFromRespawn(npc),
        startDate: "",
        endDate: "",
        useDates: false,
      },
      { keepDefaultValues: true },
    );
  };

  const toggleDates = (enabled: boolean) => {
    form.setValue("useDates", enabled);

    for (const field of enabled
      ? (["minDuration", "maxDuration"] as const)
      : (["startDate", "endDate"] as const))
      form.setValue(field, "");

    form.clearErrors();
  };

  const submit = (values: TimerAddFormValues) => {
    if (!guildId) return;

    mutate(
      {
        pathParams: { guildId },
        data: {
          ...buildManualTimerRequest(values, {
            useDates: values.useDates,
            prof: pickedNpc?.name === values.name ? pickedNpc.prof : undefined,
          }),
          world: world ?? values.world,
        },
      },
      { onSuccess: close },
    );
  };

  return {
    form,
    asksForWorld: world === null,
    worlds: worlds ?? [],
    npcs: npcSearch.data ?? [],
    usesDates,
    isPending,
    close,
    pickNpc,
    forgetNpc: () => setPickedNpc(null),
    toggleDates,
    submit: form.handleSubmit(submit),
  };
};
