import { MemberIdentity } from "@/components/common/member-identity";
import { timestampToDate } from "@/utils/date/parse-timestamp-to-date";
import type { GuildDocumentHistoryResponseDtoItemsItem } from "@lootlog/client/main";
import { cn } from "cn";
import { Trans, useTranslation } from "react-i18next";

type GuildDocHistoryVersionButtonProps = {
  history: GuildDocumentHistoryResponseDtoItemsItem;
  isSelected: boolean;
  onSelect: () => void;
};

export const GuildDocHistoryVersionButton = ({
  history,
  isSelected,
  onSelect,
}: GuildDocHistoryVersionButtonProps) => {
  const { t } = useTranslation();
  const actorName = history.actor.name ?? t("docs.list.unknownEditor");
  const actionLabel = t(`docs.history.actions.${history.action}`);
  const editedAt = timestampToDate(history.editedAt);

  const versionLabel = t("docs.history.version", {
    version: history.version,
  });

  return (
    <div
      className={cn(
        "relative rounded-md border motion-safe:transition-colors",
        isSelected
          ? "border-primary/80 bg-primary/10"
          : "border-border/80 bg-card/35 hover:border-primary/40 hover:bg-card",
      )}
      title={history.title}
    >
      <button
        type="button"
        className="absolute inset-0 rounded-md focus-ring"
        aria-label={versionLabel}
        aria-pressed={isSelected}
        onClick={onSelect}
      />
      <div className="pointer-events-none relative px-2.5 py-1.5 text-left">
        <div className="flex items-center justify-between gap-2 pl-1">
          <span className="truncate text-sm font-medium leading-tight">
            {versionLabel}
          </span>
          <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
            {editedAt}
          </span>
        </div>
        <p className="mt-1 flex flex-wrap gap-x-1 pl-1 text-xs text-muted-foreground">
          <Trans
            i18nKey="docs.history.editedBy"
            values={{ action: actionLabel }}
            components={{
              member: (
                <MemberIdentity
                  member={{ discordId: history.actor.memberId }}
                  fallback={{ name: actorName }}
                  display="name"
                  className="pointer-events-auto min-w-0"
                  nameClassName="text-xs font-normal whitespace-normal wrap-anywhere"
                />
              ),
            }}
          />
        </p>
      </div>
    </div>
  );
};
