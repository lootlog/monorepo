import { useRef, useState, type KeyboardEvent } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Schema } from "effect";
import { standardSchemaResolver } from "@hookform/resolvers/standard-schema";
import { useCreateManualTimer } from "@/hooks/api/use-create-manual-timer";
import { useDebounce } from "@lootlog/ui/hooks/use-debounce";
import { useSuggestionList } from "@/hooks/ui/use-suggestion-list";
import {
  buildManualTimerRequest,
  MANUAL_TIMER_NPC_TYPES,
  manualTimerDurationsFromRespawn,
  resolveManualTimerNpcType,
  validateManualTimerForm,
} from "@lootlog/domain/manual-timers";
import {
  type SearchTimersNpcResponseDtoOutput,
  useTimersControllerSearchNpcsWithTimerData,
} from "@lootlog/client/main";
import { useTranslation } from "react-i18next";
import { showRuntimeMessage } from "@/lib/margonem-runtime/adapters/legacy-ui-runtime-adapter";

export const EMPTY_NPC_TYPE_VALUE = "none";

type TimerFormTranslation = (
  key: string,
  options?: { min?: number; max?: number },
) => string;

const FormSchema = Schema.Struct({
  name: Schema.String,
  minDuration: Schema.optional(Schema.String),
  maxDuration: Schema.optional(Schema.String),
  lvl: Schema.optional(Schema.String),
  type: Schema.optional(Schema.Literals([...MANUAL_TIMER_NPC_TYPES, ""])),
  startDate: Schema.optional(Schema.String),
  endDate: Schema.optional(Schema.String),
});

const createFormResolver = (t: TimerFormTranslation) =>
  standardSchemaResolver(
    Schema.toStandardSchemaV1(
      FormSchema.check(
        Schema.makeFilter((data) =>
          validateManualTimerForm(data).map(({ field, code, params }) => ({
            path: [field],
            issue: t(`addForm.validation.${code}`, params),
          })),
        ),
      ),
    ),
  );

type FormValues = typeof FormSchema.Type;

export type AddTimerFormProps = {
  guildId?: string;
  world: string;
  onClose: () => void;
};

const resolveTargetGuildId = (guildId: string | undefined) =>
  guildId && guildId !== "all" ? guildId : "";

const shouldShowNoNpcResults = ({
  debouncedSearch,
  hasSearchResults,
  isFailed,
  isLoading,
  showSuggestions,
}: {
  debouncedSearch: string;
  hasSearchResults: boolean;
  isFailed: boolean;
  isLoading: boolean;
  showSuggestions: boolean;
}) =>
  showSuggestions &&
  debouncedSearch.length >= 2 &&
  !hasSearchResults &&
  !isLoading &&
  !isFailed;

const getSelectedNpcType = (npcType: FormValues["type"]) =>
  npcType || EMPTY_NPC_TYPE_VALUE;

const getNpcSearchParams = (world: string, search: string) => ({
  limit: 10,
  search,
  world,
});

export function useAddTimerForm({
  guildId,
  world,
  onClose,
}: AddTimerFormProps) {
  const { t } = useTranslation("timers");
  const { mutate: createManualTimer, isPending } = useCreateManualTimer();

  const [searchQuery, setSearchQuery] = useState("");
  const [customDatesEnabled, setCustomDatesEnabled] = useState(false);

  const selectedNpcRef = useRef<SearchTimersNpcResponseDtoOutput | null>(null);
  const debouncedSearch = useDebounce(searchQuery, 300);

  const selectedGuildId = resolveTargetGuildId(guildId);
  const searchGuildId = selectedGuildId;
  const npcSearchParams = getNpcSearchParams(world, debouncedSearch);

  const {
    data: npcResults,
    isError: npcSearchFailed,
    isFetching: npcSearchLoading,
    refetch: retryNpcSearch,
  } = useTimersControllerSearchNpcsWithTimerData(
    { guildId: searchGuildId },
    npcSearchParams,
    {
      query: {
        enabled: debouncedSearch.length >= 2 && !!searchGuildId,
        staleTime: 60000,
      },
    },
  );

  const suggestions = useSuggestionList(npcResults ?? []);
  const showSuggestions = suggestions.isOpen;

  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: createFormResolver(t),
    defaultValues: {
      name: "",
      minDuration: "",
      maxDuration: "",
      lvl: "",
      type: "",
      startDate: "",
      endDate: "",
    },
  });

  const handleNpcSelect = (npc: SearchTimersNpcResponseDtoOutput) => {
    const { minDuration, maxDuration } = manualTimerDurationsFromRespawn(npc);

    setValue("name", npc.name);
    setValue("minDuration", minDuration);
    setValue("maxDuration", maxDuration);
    setValue("lvl", String(npc.lvl));
    setValue("type", resolveManualTimerNpcType(npc.type));
    selectedNpcRef.current = npc;
    setSearchQuery("");
    suggestions.close();
  };

  const handleCustomDatesToggle = (enabled: boolean) => {
    setCustomDatesEnabled(enabled);

    if (enabled) {
      setValue("minDuration", "");
      setValue("maxDuration", "");
    } else {
      setValue("startDate", "");
      setValue("endDate", "");
    }
  };

  const handleSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) =>
    suggestions.handleKeyDown(event, handleNpcSelect);

  const onSubmit = (data: FormValues) => {
    if (!world || !selectedGuildId) return;

    const timerData = {
      ...buildManualTimerRequest(data, {
        useDates: customDatesEnabled,
        prof:
          selectedNpcRef.current?.name === data.name
            ? selectedNpcRef.current.prof
            : undefined,
      }),
      world,
      guildIds: [selectedGuildId],
    };

    const reportFailure = () =>
      showRuntimeMessage(t("messages.createFailed", { name: data.name }));

    createManualTimer(timerData, {
      onSuccess: ({ failed }) => {
        if (failed.length > 0) {
          reportFailure();

          return;
        }

        onClose();
      },
      onError: reportFailure,
    });
  };

  const [startDate, endDate, watchedNpcType] = useWatch({
    control,
    name: ["startDate", "endDate", "type"],
  });

  const selectedNpcType = getSelectedNpcType(watchedNpcType);
  const nameField = register("name");

  const hasSearchResults = Boolean(npcResults?.length);

  const showNoResults = shouldShowNoNpcResults({
    debouncedSearch,
    hasSearchResults,
    isFailed: npcSearchFailed,
    isLoading: npcSearchLoading,
    showSuggestions,
  });

  return {
    t,
    isPending,
    searchQuery,
    setSearchQuery,
    showSuggestions,
    suggestions,
    customDatesEnabled,
    selectedNpcRef,
    selectedGuildId,
    npcResults,
    npcSearchFailed,
    npcSearchLoading,
    retryNpcSearch,
    register,
    handleSubmit,
    setValue,
    errors,
    handleNpcSelect,
    handleCustomDatesToggle,
    handleSearchKeyDown,
    onSubmit,
    startDate,
    endDate,
    selectedNpcType,
    nameField,
    hasSearchResults,
    showNoResults,
  };
}
