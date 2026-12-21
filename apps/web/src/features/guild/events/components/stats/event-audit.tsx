import { useState } from "react";
import { useListEventAudit } from "@lootlog/client/main";
import { useTranslation } from "react-i18next";
import { Button } from "@lootlog/ui/components/button";
import { PRODUCT_LOCALE } from "@lootlog/domain/locale";
import { useGuildPermissions } from "@/hooks/api/use-guild-permissions";
import { QueryErrorNotice } from "@/components/common/query-error-notice";
import { canManageEvent } from "../../utils/event-access";

export function EventAudit({
  params,
}: {
  params: { guildId: string; eventId: string };
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const { data: policy } = useGuildPermissions();
  const canManage = canManageEvent(policy);

  const audit = useListEventAudit(params, {
    query: { enabled: open && canManage },
  });

  if (!canManage) return null;

  return (
    <details
      className="border-t text-sm wrap-anywhere"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className="cursor-pointer p-3 sm:px-4 font-medium focus-ring-inset">
        {t("events.audit.title")}
      </summary>
      {open && (
        <>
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
            <p className="p-3 text-muted-foreground">
              {t("events.audit.empty")}
            </p>
          )}
        </>
      )}
    </details>
  );
}
