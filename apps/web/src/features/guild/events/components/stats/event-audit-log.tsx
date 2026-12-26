import { EmptyState } from "@lootlog/ui/components/empty-state";
import { History } from "lucide-react";
import { useListEventAudit } from "@lootlog/client/main";
import { useTranslation } from "react-i18next";
import { Button } from "@lootlog/ui/components/button";
import { PRODUCT_LOCALE } from "@lootlog/domain/locale";
import { QueryErrorNotice } from "@/components/common/query-error-notice";

export type EventAuditProps = { params: { guildId: string; eventId: string } };

export function EventAuditLog({ params }: EventAuditProps) {
  const { t } = useTranslation();
  const audit = useListEventAudit(params);

  return (
    <div className="text-sm wrap-anywhere">
      <div className="flex items-center justify-between flex-wrap gap-2 p-3 sm:px-4">
        <p className="text-muted-foreground">{t("events.audit.hint")}</p>
        <Button
          size="sm"
          variant="chip"
          loading={audit.isFetching}
          onClick={() => void audit.refetch()}
        >
          {t("events.audit.refresh")}
        </Button>
      </div>
      {audit.error ? (
        <QueryErrorNotice
          message={t("events.error")}
          onRetry={() => void audit.refetch()}
        />
      ) : audit.isLoading ? (
        <p className="p-3" role="status">
          {t("common.loading")}
        </p>
      ) : audit.data?.length ? (
        <ol className="divide-y">
          {audit.data.map((item) => (
            <li
              className="grid gap-2 p-3 sm:px-4 sm:grid-cols-2 xl:grid-cols-4"
              key={item.id}
            >
              <time className="tabular-nums" dateTime={item.at}>
                {new Date(item.at).toLocaleString(PRODUCT_LOCALE)}
              </time>
              <strong>{item.actor ?? t("events.audit.system")}</strong>
              <span>
                {t("events.audit.action." + item.action, {
                  defaultValue: t("events.audit.unknown"),
                })}
              </span>
              {item.heroName && <span>{item.heroName}</span>}
            </li>
          ))}
        </ol>
      ) : (
        <EmptyState
          compact
          scene="history"
          icon={History}
          title={t("events.audit.empty")}
        />
      )}
    </div>
  );
}
