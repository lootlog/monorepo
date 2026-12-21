import { useRef, useState, type KeyboardEvent } from "react";
import { Schema } from "effect";
import { useCreateManualTimer } from "@/hooks/api/use-create-manual-timer";
import { useDebounce } from "@lootlog/ui/hooks/use-debounce";
import { useSchemaForm } from "@/hooks/ui/use-schema-form";
import { useSuggestionList } from "@/hooks/ui/use-suggestion-list";
import {
  buildManualTimerRequest,
  MANUAL_TIMER_NPC_TYPES,
  manualTimerDurationsFromRespawn,
  resolveManualTimerNpcType,
  validateManualTimerForm,
} from "@lootlog/domain/manual-timers";
import {
  type SearchTimersNpcResponseDto,
  useSearchNpcsWithTimerData,
} from "@lootlog/client/main";
import { useTranslation } from "@/i18n/translation";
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

const createValidatedFormSchema = (t: TimerFormTranslation) =>
  Schema.toStandardSchemaV1(
    FormSchema.check(
      Schema.makeFilter((data) =>
        validateManualTimerForm(data).map(({ field, code, params }) => ({
          path: [field],
          issue: t(`addForm.validation.${code}`, params),
        })),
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

const INITIAL_VALUES: FormValues = {
  name: "",
  minDuration: "",
  maxDuration: "",
  lvl: "",
  type: "",
  startDate: "",
  endDate: "",
};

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

  const selectedNpcRef = useRef<SearchTimersNpcResponseDto | null>(null);
  const debouncedSearch = useDebounce(searchQuery, 300);

  const selectedGuildId = resolveTargetGuildId(guildId);
  const searchGuildId = selectedGuildId;
  const npcSearchParams = getNpcSearchParams(world, debouncedSearch);

  const {
    data: npcResults,
    isError: npcSearchFailed,
    isFetching: npcSearchLoading,
    refetch: retryNpcSearch,
  } = useSearchNpcsWithTimerData({ guildId: searchGuildId }, npcSearchParams, {
    query: {
      enabled: debouncedSearch.length >= 2 && !!searchGuildId,
      staleTime: 60000,
    },
  });

  const suggestions = useSuggestionList(npcResults ?? []);
  const showSuggestions = suggestions.isOpen;

  const { values, errors, field, setValues, handleSubmit } = useSchemaForm({
    schema: createValidatedFormSchema(t),
    initialValues: INITIAL_VALUES,
  });

  const handleNpcSelect = (npc: SearchTimersNpcResponseDto) => {
    const { minDuration, maxDuration } = manualTimerDurationsFromRespawn(npc);

    setValues({
      name: npc.name,
      minDuration,
      maxDuration,
      lvl: String(npc.lvl),
      type: resolveManualTimerNpcType(npc.type),
    });
    selectedNpcRef.current = npc;
    setSearchQuery("");
    suggestions.close();
  };

  const handleCustomDatesToggle = (enabled: boolean) => {
    setCustomDatesEnabled(enabled);

    setValues(
      enabled
        ? { minDuration: "", maxDuration: "" }
        : { startDate: "", endDate: "" },
    );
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

  const { startDate, endDate } = values;
  const selectedNpcType = getSelectedNpcType(values.type);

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
    field,
    handleSubmit,
    setValues,
    errors,
    handleNpcSelect,
    handleCustomDatesToggle,
    handleSearchKeyDown,
    onSubmit,
    startDate,
    endDate,
    selectedNpcType,
    hasSearchResults,
    showNoResults,
  };
}
