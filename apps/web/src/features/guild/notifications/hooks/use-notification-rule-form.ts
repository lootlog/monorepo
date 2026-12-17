import { getNotificationFieldVisibility } from "../utils/notification-field-visibility";
import { Schema } from "effect";
import { useEffect, useRef, useState } from "react";
import { standardSchemaResolver } from "@hookform/resolvers/standard-schema";
import { useForm, useWatch, type UseFormReturn } from "react-hook-form";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { toast } from "@lootlog/ui/lib/toast";
import { useNavigate, useParams } from "@tanstack/react-router";
import { getApiErrorMessage } from "@lootlog/client/transport";
import {
  CreateNotificationRuleDtoScheduleAnchor as NotificationScheduleAnchor,
  CreateNotificationRuleDtoScheduleStrategy as NotificationScheduleStrategy,
  CreateNotificationRuleDtoTriggerType as NotificationTriggerType,
  type NotificationTargetResponseDto,
  useNotificationsGuildControllerCreateGuildRule,
  useNotificationsGuildControllerGetGuildRules,
  useNotificationsGuildControllerGetGuildTargets,
  useNotificationsGuildControllerUpdateGuildRule,
  useRolesControllerGetGuildRoles,
  useGuildsControllerGetWorldsByGuildId,
  type SearchTimersNpcResponseDtoOutput,
  type TimersControllerSearchNpcsWithTimerDataParams,
  useTimersControllerSearchNpcsWithTimerData,
} from "@lootlog/client/main";

import { useQueryClient } from "@tanstack/react-query";
import {
  getGuildNotificationTargetLabel,
  mergeGuildNotificationTargets,
} from "../utils/notification-settings.utils";
import {
  ruleFormSchema,
  ALL_WORLDS_VALUE,
  type RuleFormValues,
} from "../utils/notification-rule-form.schema";
import {
  buildNotificationRuleNpcFilterPayload,
  findSelectedTimerNpc,
  getNotificationRuleNpcIdsForSubmit,
  getNotificationRuleNpcLookupParams,
  hasTimerNpcSelection,
  parseManualNotificationRuleNpcIds,
  parseNotificationRuleNpcSelection,
  toTimerNpcSearchSelection,
} from "../utils/notification-rule-form-npc.utils";
import { ROUTES } from "@/config/routes";
import { useGuildId } from "@/hooks/context/use-guild-id";

import { invalidateGuildNotificationQueries } from "../notifications-api";
import {
  getDefaultContentTemplate,
  getEmptyRuleFormValues,
  getRuleFormDefaultValues,
  getScheduledMessagePayload,
} from "../utils/notification-rule-form-values.utils";

const getWorldOptions = (
  worlds: string[],
  ruleWorld: string | null | undefined,
) => {
  const options = [...worlds];

  if (ruleWorld && !options.includes(ruleWorld)) {
    options.unshift(ruleWorld);
  }

  return options;
};

const TIMER_NPC_SEARCH_LIMIT = 50;

const NUMERIC_NPC_SEARCH_PATTERN = /^\d+$/;

const getTimerNpcSearchParams = (
  search: string,
  world: string | undefined,
): TimersControllerSearchNpcsWithTimerDataParams => {
  const term = search.trim();

  const criteria = NUMERIC_NPC_SEARCH_PATTERN.test(term)
    ? { npcIds: [Number(term)], templateIds: [Number(term)] }
    : { search: term };

  return { ...criteria, world, limit: TIMER_NPC_SEARCH_LIMIT };
};

export type NotificationNpcOption = {
  value: string;
  label: string;
  npc?: {
    name: string;
    icon: string;
    type: SearchTimersNpcResponseDtoOutput["type"];
    lvl: number;
    npcId: number;
  };
};

const toNpcOption = (
  value: string,
  timer: SearchTimersNpcResponseDtoOutput | undefined,
  t: TFunction,
): NotificationNpcOption => {
  const { isTemplate, id } = parseNotificationRuleNpcSelection(value);

  if (!timer) {
    return {
      value,
      label: t(
        isTemplate
          ? "settings.notifications.npcOption.unmatchedTemplate"
          : "settings.notifications.npcOption.unmatched",
        { id },
      ),
    };
  }

  return {
    value,
    label: t(
      isTemplate
        ? "settings.notifications.npcOption.template"
        : "settings.notifications.npcOption.spawn",
      { name: timer.name, id: timer.npcId },
    ),
    npc: {
      name: timer.name,
      icon: timer.icon,
      type: timer.type,
      lvl: timer.lvl,
      npcId: timer.npcId,
    },
  };
};

const getNpcOptions = (
  selected: { values: string[]; timers?: SearchTimersNpcResponseDtoOutput[] },
  searched: SearchTimersNpcResponseDtoOutput[],
  isAllWorlds: boolean,
  t: TFunction,
) => {
  const options = new Map<string, NotificationNpcOption>();

  if (selected.timers) {
    for (const value of selected.values) {
      const timer = findSelectedTimerNpc(value, selected.timers);
      options.set(value, toNpcOption(value, timer, t));
    }
  }

  for (const timer of searched) {
    const value = toTimerNpcSearchSelection(timer, isAllWorlds);

    if (value && !options.has(value)) {
      options.set(value, toNpcOption(value, timer, t));
    }
  }

  return Array.from(options.values());
};

const useNotificationRuleData = (
  guildId: string | undefined,
  ruleId: string | undefined,
) => {
  const queryGuildId = guildId ?? "";

  const targetsQuery = useNotificationsGuildControllerGetGuildTargets({
    guildId: queryGuildId,
  });

  const rulesQuery = useNotificationsGuildControllerGetGuildRules({
    guildId: queryGuildId,
  });

  const { data: worlds = [] } = useGuildsControllerGetWorldsByGuildId({
    guildId: queryGuildId,
  });

  const { data: guildRoles = [] } = useRolesControllerGetGuildRoles({
    guildId: queryGuildId,
  });

  const rule = ruleId
    ? rulesQuery.data?.items.find((item) => String(item.id) === ruleId)
    : undefined;

  return {
    targetsQuery,
    rulesQuery,
    worlds,
    guildRoles,
    rule,
    maxNpcCount: rulesQuery.data?.limits?.maxNpcsPerRule ?? 5,
  };
};

const useTimerNpcSelection = (
  form: Pick<UseFormReturn<RuleFormValues>, "control">,
  guildId: string | undefined,
  npcSearch: string,
  t: TFunction,
) => {
  const [selectedWorld, manualNpcEntry, watchedNpcIds, manualNpcIds] = useWatch(
    {
      control: form.control,
      name: ["world", "manualNpcEntry", "npcIds", "manualNpcIds"],
    },
  );

  const isManualNpcEntry = manualNpcEntry ?? false;
  const selectedNpcIds = watchedNpcIds ?? [];

  const normalizedWorld =
    selectedWorld !== ALL_WORLDS_VALUE ? selectedWorld : undefined;

  const selectedNpcSearchParams = {
    ...getNotificationRuleNpcLookupParams(selectedNpcIds),
    world: normalizedWorld,
    limit: TIMER_NPC_SEARCH_LIMIT,
  };

  const searchPathParams = { guildId: guildId ?? "" };

  const selectedNpcQuery = useTimersControllerSearchNpcsWithTimerData(
    searchPathParams,
    selectedNpcSearchParams,
    {
      query: {
        enabled: !!guildId && !isManualNpcEntry && selectedNpcIds.length > 0,
      },
    },
  );

  const searchedNpcSearchParams = getTimerNpcSearchParams(
    npcSearch,
    normalizedWorld,
  );

  const hasNpcSearch = npcSearch.trim().length > 0;

  const searchedNpcQuery = useTimersControllerSearchNpcsWithTimerData(
    searchPathParams,
    searchedNpcSearchParams,
    {
      query: {
        enabled: !!guildId && !isManualNpcEntry && hasNpcSearch,
      },
    },
  );

  const isAllWorlds = normalizedWorld === undefined;

  const npcOptions = getNpcOptions(
    { values: selectedNpcIds, timers: selectedNpcQuery.data },
    searchedNpcQuery.data ?? [],
    isAllWorlds,
    t,
  );

  const activeNpcQuery = hasNpcSearch ? searchedNpcQuery : selectedNpcQuery;

  const npcSelections = isManualNpcEntry
    ? parseManualNotificationRuleNpcIds(manualNpcIds ?? "").ids
    : selectedNpcIds;

  return {
    isManualNpcEntry,
    npcOptions,
    npcSearchError:
      activeNpcQuery.isEnabled && activeNpcQuery.isError
        ? t("common.searchUnavailable")
        : undefined,
    isAllWorlds,
    hasAllWorldTimerNpcSelection:
      isAllWorlds && hasTimerNpcSelection(npcSelections),
    searchedNpcQuery,
  };
};

const decodeNotificationRuleRouteParams = Schema.decodeUnknownSync(
  Schema.Struct({ ruleId: Schema.optional(Schema.String) }),
);

export const useNotificationRuleForm = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const guildId = useGuildId();
  const queryClient = useQueryClient();
  const params = useParams({ strict: false });
  const ruleId = decodeNotificationRuleRouteParams(params).ruleId;
  const isCreateMode = ruleId === undefined;
  const draftIdentity = JSON.stringify([guildId, ruleId]);

  const { targetsQuery, rulesQuery, worlds, guildRoles, rule, maxNpcCount } =
    useNotificationRuleData(guildId, ruleId);

  const targets = targetsQuery.data ?? [];

  const createRule = useNotificationsGuildControllerCreateGuildRule({
    mutation: {
      onSuccess: async () => {
        if (!guildId) {
          return;
        }

        await invalidateGuildNotificationQueries(queryClient, guildId);
      },
    },
  });

  const updateRule = useNotificationsGuildControllerUpdateGuildRule({
    mutation: {
      onSuccess: async () => {
        if (!guildId) {
          return;
        }

        await invalidateGuildNotificationQueries(queryClient, guildId);
      },
    },
  });

  const [draftOptions, setDraftOptions] = useState<{
    identity: string;
    npcSearch: string;
    extraTargets: NotificationTargetResponseDto[];
  }>({ identity: draftIdentity, npcSearch: "", extraTargets: [] });

  const { npcSearch, extraTargets } =
    draftOptions.identity === draftIdentity
      ? draftOptions
      : { npcSearch: "", extraTargets: [] };

  const setNpcSearch = (value: string) => {
    setDraftOptions({
      identity: draftIdentity,
      npcSearch: value,
      extraTargets,
    });
  };

  const [formResetKey, setFormResetKey] = useState(0);

  const [isCreateTargetDialogOpen, setIsCreateTargetDialogOpen] =
    useState(false);

  const form = useForm<RuleFormValues>({
    resolver: standardSchemaResolver(ruleFormSchema(t, maxNpcCount)),
    defaultValues: getEmptyRuleFormValues(),
  });

  const initializedDraft = useRef<
    { identity: string; rule: typeof rule } | undefined
  >(undefined);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- resets the form store when the edited rule loads or refetches, keeping dirty values on refetch
  useEffect(() => {
    const initialized = initializedDraft.current;

    if (
      (initialized?.identity === draftIdentity && initialized.rule === rule) ||
      (ruleId !== undefined && !rule)
    ) {
      return;
    }

    initializedDraft.current = { identity: draftIdentity, rule };

    const isRefetch = initialized?.identity === draftIdentity;

    const keepsContentDraft =
      isRefetch && form.getFieldState("contentTemplate").isDirty;

    form.reset(getRuleFormDefaultValues(rule), { keepDirtyValues: isRefetch });

    if (!keepsContentDraft) setFormResetKey((prev) => prev + 1);
  }, [draftIdentity, form, rule, ruleId]);

  const mergedTargets = mergeGuildNotificationTargets(targets, extraTargets);

  const [contentTemplate, watchedTriggerType, watchedIntervalType] = useWatch({
    control: form.control,
    name: ["contentTemplate", "triggerType", "scheduleIntervalType"],
  });

  const {
    isScheduledMessage,
    isHeroSighting,
    isLootDraw,
    isGuildLoot,
    isTimerRule,
    isRecurring,
    showScheduledAtField,
    showTimeOfDayField,
    showWeekdayField,
    showIntervalValueField,
  } = getNotificationFieldVisibility(watchedTriggerType, watchedIntervalType);

  const {
    isManualNpcEntry,
    npcOptions,
    npcSearchError,
    isAllWorlds,
    hasAllWorldTimerNpcSelection,
    searchedNpcQuery,
  } = useTimerNpcSelection(form, guildId, npcSearch, t);

  const targetOptions = mergedTargets.map((target) => ({
    value: String(target.id),
    label: getGuildNotificationTargetLabel(target),
  }));

  const worldOptions = getWorldOptions(worlds, rule?.world);

  const isSubmitting = createRule.isPending || updateRule.isPending;
  const isLoading = targetsQuery.isLoading || rulesQuery.isLoading;
  const isError = targetsQuery.isError || rulesQuery.isError;
  const isRetrying = targetsQuery.isFetching || rulesQuery.isFetching;

  const retry = () => {
    if (targetsQuery.isError) void targetsQuery.refetch();

    if (rulesQuery.isError) void rulesQuery.refetch();
  };

  const navigateBack = () => {
    if (guildId) {
      navigate({ to: ROUTES.guild.notifications.base(guildId) });
    }
  };

  const handleTargetCreated = (
    createdTarget: NotificationTargetResponseDto,
  ) => {
    setDraftOptions((current) => {
      const currentDraft =
        current.identity === draftIdentity
          ? current
          : { npcSearch: "", extraTargets: [] };

      return {
        identity: draftIdentity,
        npcSearch: currentDraft.npcSearch,
        extraTargets: [...currentDraft.extraTargets, createdTarget],
      };
    });
    form.setValue(
      "targetIds",
      Array.from(
        new Set([...form.getValues("targetIds"), String(createdTarget.id)]),
      ),
      {
        shouldDirty: true,
        shouldValidate: true,
      },
    );
    setIsCreateTargetDialogOpen(false);
  };

  const handleManualNpcEntryChange = (enabled: boolean) => {
    form.setValue("manualNpcEntry", enabled, {
      shouldDirty: true,
      shouldValidate: true,
    });

    if (!enabled) {
      return;
    }

    setNpcSearch("");

    const currentManualNpcIds = (form.getValues("manualNpcIds") ?? "").trim();

    if (currentManualNpcIds.length > 0) {
      return;
    }

    const currentSelectedNpcIds = form.getValues("npcIds") ?? [];

    if (currentSelectedNpcIds.length === 0) {
      return;
    }

    form.setValue("manualNpcIds", currentSelectedNpcIds.join("\n"), {
      shouldDirty: true,
      shouldValidate: true,
    });
  };

  const handleSubmit = async (values: RuleFormValues) => {
    const trimmedName = values.name.trim();

    const basePayload = {
      name: trimmedName.length > 0 ? trimmedName : null,
      contentTemplate: values.contentTemplate.trim(),
      triggerType: values.triggerType,
      targetIds: values.targetIds.map((targetId) => Number(targetId)),
      createThread: values.createThread ?? false,
      enabled: values.enabled,
    };

    const world =
      values.world !== ALL_WORLDS_VALUE
        ? (values.world ?? undefined)
        : undefined;

    const buildPayload = () => {
      if (
        values.triggerType === NotificationTriggerType.SCHEDULED_MESSAGE ||
        values.triggerType === NotificationTriggerType.PERIODIC_DIGEST
      ) {
        return {
          ...basePayload,
          ...getScheduledMessagePayload(values, rule?.scheduledUntil),
        };
      }

      if (values.triggerType === NotificationTriggerType.HERO_SIGHTED) {
        return {
          ...basePayload,
          world,
          npcLevelMin: values.npcLevelMin ?? null,
          npcLevelMax: values.npcLevelMax ?? null,
        };
      }

      if (values.triggerType === NotificationTriggerType.GUILD_LOOT_DROPPED) {
        return {
          ...basePayload,
          world,
          rarities: values.rarities ?? [],
          npcTypes: values.npcTypes ?? [],
        };
      }

      if (
        values.triggerType === NotificationTriggerType.LOOT_DRAW_RESOLVED ||
        values.triggerType === NotificationTriggerType.BINGO_MILESTONE ||
        values.triggerType === NotificationTriggerType.PARTY_GATHERING_CREATED
      ) {
        return { ...basePayload, world };
      }

      const npcFilterPayload = buildNotificationRuleNpcFilterPayload(
        getNotificationRuleNpcIdsForSubmit(values),
      );

      return {
        ...basePayload,
        world,
        scheduleStrategy: NotificationScheduleStrategy.SPAWN_WINDOW_RELATIVE,
        scheduleAnchor:
          values.scheduleAnchor ?? NotificationScheduleAnchor.MIN_SPAWN,
        scheduleOffsetMinutes: Number(values.scheduleOffsetMinutes),
        ...npcFilterPayload,
      };
    };

    const payload = buildPayload();

    const saveErrorMessage = t(
      isCreateMode
        ? "settings.notifications.toasts.ruleCreateError"
        : "settings.notifications.toasts.ruleUpdateError",
    );

    if (!guildId && (isCreateMode || rule)) {
      toast.error(saveErrorMessage);

      return;
    }

    try {
      if (isCreateMode && guildId) {
        await createRule.mutateAsync({
          pathParams: { guildId },
          data: payload,
        });
        toast.success(t("settings.notifications.toasts.ruleCreated"));
      } else if (rule && guildId) {
        await updateRule.mutateAsync({
          pathParams: { guildId, ruleId: rule.id },
          data: payload,
        });
        toast.success(t("settings.notifications.toasts.ruleUpdated"));
      }

      navigateBack();
    } catch (error) {
      toast.error(getApiErrorMessage(error) ?? saveErrorMessage);
    }
  };

  return {
    t,
    form,
    rule,
    isCreateMode,
    isLoading,
    isError,
    isRetrying,
    retry,
    guildId,
    isSubmitting,
    isScheduledMessage,
    isHeroSighting,
    isLootDraw,
    isGuildLoot,
    isTimerRule,
    isRecurring,
    showScheduledAtField,
    showTimeOfDayField,
    showWeekdayField,
    showIntervalValueField,
    maxNpcCount,
    npcSearch,
    setNpcSearch,
    npcOptions,
    npcSearchError,
    isAllWorlds,
    hasAllWorldTimerNpcSelection,
    searchedNpcQuery,
    targetOptions,
    worldOptions,
    mergedTargets,
    guildRoles,
    contentTemplate,
    watchedTriggerType,
    isManualNpcEntry,
    formResetKey,
    isCreateTargetDialogOpen,
    setIsCreateTargetDialogOpen,
    getDefaultContentTemplate,
    navigateBack,
    handleTargetCreated,
    handleManualNpcEntryChange,
    handleSubmit,
  };
};
