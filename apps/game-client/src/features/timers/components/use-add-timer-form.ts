import { useState, type KeyboardEvent } from "react";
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
import { getFixedT } from "@/i18n/translation";
import { showRuntimeMessage } from "@/lib/margonem-runtime/adapters/legacy-ui-runtime-adapter";

const t = getFixedT("timers");

export const EMPTY_NPC_TYPE_VALUE = "none";

const FormSchema = Schema.Struct({
  name: Schema.String,
  minDuration: Schema.optional(Schema.String),
  maxDuration: Schema.optional(Schema.String),
  killedAt: Schema.optional(Schema.String),
  lvl: Schema.optional(Schema.String),
  type: Schema.optional(Schema.Literals([...MANUAL_TIMER_NPC_TYPES, ""])),
  startDate: Schema.optional(Schema.String),
  endDate: Schema.optional(Schema.String),
});

const createFormSchema = (
  useDates: boolean,
  npc?: SearchTimersNpcResponseDto,
) =>
  Schema.toStandardSchemaV1(
    FormSchema.check(
      Schema.makeFilter((data) =>
        validateManualTimerForm(
          useDates ? { ...data, useDates } : data,
          npc,
        ).map(({ field, code, params }) => ({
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

const INITIAL_VALUES: FormValues = {
  name: "",
  minDuration: "",
  maxDuration: "",
  killedAt: "",
  lvl: "",
  type: "",
  startDate: "",
  endDate: "",
};

export function useAddTimerForm({
  guildId,
  world,
  onClose,
}: AddTimerFormProps) {
  const { mutate: createManualTimer, isPending } = useCreateManualTimer();

  const [searchQuery, setSearchQuery] = useState("");
  const [customDatesEnabled, setCustomDatesEnabled] = useState(false);

  const [selectedNpc, setSelectedNpc] = useState<SearchTimersNpcResponseDto>();
  const debouncedSearch = useDebounce(searchQuery.trim(), 300);

  const selectedGuildId = resolveTargetGuildId(guildId);

  const npcSearchParams = {
    limit: 10,
    search: debouncedSearch,
    world,
    includeDeleted: true,
  };

  const {
    data,
    isError: npcSearchFailed,
    isFetching: npcSearchLoading,
    refetch: retryNpcSearch,
  } = useSearchNpcsWithTimerData(
    { guildId: selectedGuildId },
    npcSearchParams,
    {
      query: {
        enabled: debouncedSearch.length >= 2 && !!selectedGuildId,
        staleTime: 0,
      },
    },
  );

  const npcResults = searchQuery.trim() === debouncedSearch ? data : undefined;
  const suggestions = useSuggestionList(npcResults ?? []);
  const showSuggestions = suggestions.isOpen;

  const { values, errors, field, setValues, handleSubmit } = useSchemaForm({
    schema: createFormSchema(customDatesEnabled, selectedNpc),
    initialValues: INITIAL_VALUES,
  });

  const handleNpcSelect = (npc: SearchTimersNpcResponseDto) => {
    const { minDuration, maxDuration } = manualTimerDurationsFromRespawn(npc);

    setValues({
      name: npc.name,
      minDuration: customDatesEnabled ? "" : minDuration,
      maxDuration: customDatesEnabled ? "" : maxDuration,
      lvl: npc.lvl > 0 ? String(npc.lvl) : "",
      type: resolveManualTimerNpcType(npc.type),
    });
    setSelectedNpc(npc);
    setSearchQuery("");
    suggestions.close();
  };

  const handleCustomDatesToggle = (enabled: boolean) => {
    setCustomDatesEnabled(enabled);

    setValues(
      enabled
        ? { minDuration: "", maxDuration: "" }
        : {
            startDate: "",
            endDate: "",
            ...(selectedNpc && manualTimerDurationsFromRespawn(selectedNpc)),
          },
    );
  };

  const handleSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) =>
    suggestions.handleKeyDown(event, handleNpcSelect);

  const onSubmit = (data: FormValues) => {
    if (!world || !selectedGuildId) return;

    const timerData = {
      ...buildManualTimerRequest(data, {
        useDates: customDatesEnabled,
        prof: selectedNpc?.prof,
        npc: selectedNpc,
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
  const selectedNpcType = values.type || EMPTY_NPC_TYPE_VALUE;

  const hasSearchResults = Boolean(npcResults?.length);

  const showNoResults = shouldShowNoNpcResults({
    debouncedSearch,
    hasSearchResults,
    isFailed: npcSearchFailed,
    isLoading: npcSearchLoading,
    showSuggestions: showSuggestions && searchQuery.trim() === debouncedSearch,
  });

  return {
    t,
    isPending,
    searchQuery,
    setSearchQuery,
    showSuggestions,
    suggestions,
    customDatesEnabled,
    forgetNpc: () => setSelectedNpc(undefined),
    hasNpcMaximum: (selectedNpc?.latestRespBaseSeconds ?? 0) > 0,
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
