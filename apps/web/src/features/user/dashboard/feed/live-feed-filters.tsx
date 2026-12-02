import { useTranslation } from "react-i18next";
import { Server, Skull } from "lucide-react";
import { useUsersControllerGetCurrentUserAccessibleGuilds } from "@lootlog/client/main";
import {
  ACTIVITY_FEED_NPC_CATEGORIES,
  type ActivityFeedNpcCategory,
  type ActivityFeedSettings,
} from "@lootlog/domain/activity-feed";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@lootlog/ui/components/avatar";
import { FilterPopover } from "@lootlog/ui/components/filter-popover";
import { FilterPanelField } from "@/components/filters/filter-panel-field";
import { LabeledSwitch } from "@lootlog/ui/components/labeled-switch";

type Props = {
  settings: ActivityFeedSettings;
  disabled: boolean;
  onChange: (patch: Partial<ActivityFeedSettings>) => void;
};

const toggle = <T,>(values: ReadonlyArray<T>, value: T) =>
  values.includes(value)
    ? values.filter((current) => current !== value)
    : [...values, value];

export function LiveFeedFilters({ settings, disabled, onChange }: Props) {
  const { t } = useTranslation();

  const { data: guilds = [] } =
    useUsersControllerGetCurrentUserAccessibleGuilds();

  const excludedGuildIds = new Set(settings.excludedGuildIds);
  const excludedCategories = new Set(settings.excludedNpcCategories);

  const includedGuildIds = guilds
    .filter((guild) => !excludedGuildIds.has(guild.id))
    .map((guild) => guild.id);

  const includedCategories = ACTIVITY_FEED_NPC_CATEGORIES.filter(
    (category) => !excludedCategories.has(category),
  );

  const categoryLabel = (category: ActivityFeedNpcCategory) =>
    category === "OTHER"
      ? t("statistics.feedOtherNpcs")
      : t(`npcType.${category}`);

  return (
    <>
      <FilterPanelField label={t("statistics.feedLootlogs")}>
        <FilterPopover
          icon={Server}
          multiSelect
          options={guilds.map((guild) => ({
            value: guild.id,
            label: guild.name,
            render: () => (
              <span className="flex min-w-0 items-center gap-2">
                <Avatar className="size-5 rounded-md" aria-hidden>
                  <AvatarImage src={guild.icon ?? undefined} alt="" />
                  <AvatarFallback className="rounded-none text-[0.625rem] font-medium">
                    {guild.name.charAt(0).toUpperCase() || "?"}
                  </AvatarFallback>
                </Avatar>
                <span className="truncate">{guild.name}</span>
              </span>
            ),
          }))}
          value={includedGuildIds}
          onValueChange={(guildId) =>
            onChange({
              excludedGuildIds: toggle(
                settings.excludedGuildIds.filter((id) =>
                  guilds.some((guild) => guild.id === id),
                ),
                guildId,
              ),
            })
          }
          placeholder={t("statistics.feedLootlogs")}
          searchPlaceholder={t("statistics.feedLootlogsSearch")}
          emptyMessage={t("common.noResults")}
          width="w-full"
          disabled={disabled || guilds.length === 0}
          renderTriggerLabel={(count) =>
            count === guilds.length
              ? t("statistics.feedAllLootlogs")
              : t("statistics.feedSelectedLootlogs", {
                  count,
                  total: guilds.length,
                })
          }
        />
      </FilterPanelField>
      <FilterPanelField label={t("kills.filters.npcType")}>
        <FilterPopover
          icon={Skull}
          multiSelect
          showSearch={false}
          options={ACTIVITY_FEED_NPC_CATEGORIES.map((category) => ({
            value: category,
            label: categoryLabel(category),
          }))}
          value={includedCategories}
          onValueChange={(category) =>
            onChange({
              excludedNpcCategories: toggle(
                settings.excludedNpcCategories,
                category,
              ),
            })
          }
          placeholder={t("kills.filters.npcType")}
          width="w-full"
          disabled={disabled}
          renderTriggerLabel={(count) =>
            count === ACTIVITY_FEED_NPC_CATEGORIES.length
              ? t("kills.filters.allTypes")
              : t("statistics.feedSelectedTypes", {
                  count,
                  total: ACTIVITY_FEED_NPC_CATEGORIES.length,
                })
          }
        />
      </FilterPanelField>
      <FilterPanelField>
        <LabeledSwitch
          label={t("statistics.feedWithLootOnly")}
          checked={settings.withLootOnly}
          disabled={disabled}
          onChange={(checked) => onChange({ withLootOnly: checked })}
        />
      </FilterPanelField>
    </>
  );
}
