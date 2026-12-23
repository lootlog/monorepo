import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@lootlog/ui/components/button";
import { Dialog } from "@lootlog/ui/components/dialog";
import { Label } from "@lootlog/ui/components/label";
import { EventDateTimePicker } from "../shared/event-date-time-picker";
import { toast } from "@lootlog/ui/lib/toast";
import { RefreshCw } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListEventRanking,
  useRecalculateEventPoints,
  type EventOverviewResponseDto,
} from "@lootlog/client/main";
import { ScrollableDialogContent } from "@/components/common/scrollable-dialog-content";
import { IconDialogHeader } from "@/components/common/icon-dialog-header";
import { DialogActionFooter } from "@/components/common/dialog-action-footer";
import { invalidateKillQueries } from "../../hooks/mutations/invalidate-kill-queries";
import { EventSelect } from "../shared/event-select";
import { fromDateTimeLocalValueToIso } from "../../utils/date-time-local";
import { formatPoints, formatSignedPoints } from "../../utils/format-points";

export function RecalculateDialog({
  event,
  params,
  disabled,
}: {
  event: EventOverviewResponseDto;
  params: { guildId: string; eventId: string };
  disabled: boolean;
}) {
  const { t } = useTranslation();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [scope, setScope] = useState({ heroId: "", from: "", to: "" });
  const client = useQueryClient();
  const mutation = useRecalculateEventPoints();
  const result = mutation.data;

  const ranking = useListEventRanking(params, undefined, {
    query: { enabled: open },
  });

  const names = new Map(
    ranking.data?.map((row) => [row.memberId, row.member.name]),
  );

  const targets = new Map(
    event.heroNpcs.map((hero) => [hero.id, hero.npcName]),
  );

  const invalidRange = Boolean(scope.to && scope.from >= scope.to);

  const submit = async () => {
    const previewId = result?.previewId;

    try {
      await mutation.mutateAsync({
        pathParams: params,
        params: {
          heroId: scope.heroId || undefined,
          from: fromDateTimeLocalValueToIso(scope.from),
          to: fromDateTimeLocalValueToIso(scope.to),
          ...(previewId ? { previewId } : { preview: "true" }),
        },
      });

      if (previewId) {
        invalidateKillQueries(client, params.guildId, params.eventId);
        toast.success(t("events.scoring.recalculateSuccess"));
        setOpen(false);
      }
    } catch {
      toast.error(t("events.scoring.recalculateError"));
    }
  };

  const change = (next: typeof scope) => {
    mutation.reset();
    setScope(next);
  };

  return (
    <>
      <Button
        type="button"
        disabled={disabled}
        variant="ghost"
        size="sm"
        onClick={() => {
          mutation.reset();
          setOpen(true);
        }}
      >
        {t("events.scoring.recalculateButton")}
      </Button>
      <Dialog
        open={open}
        onOpenChange={(value) => {
          if (!mutation.isPending) setOpen(value);
        }}
      >
        <ScrollableDialogContent>
          <IconDialogHeader
            icon={RefreshCw}
            title={t("events.scoring.recalculateButton")}
            description={t("events.review.scope")}
          />
          <div className="space-y-4 overflow-auto p-5">
            <fieldset disabled={mutation.isPending} className="space-y-3">
              <EventSelect
                label={t("events.kills.monster")}
                values={["", ...targets.keys()]}
                value={scope.heroId}
                describe={(id) => targets.get(id) ?? t("events.heroTabs.all")}
                onChange={(heroId) => change({ ...scope, heroId })}
              />
              {(["from", "to"] as const).map((field) => (
                <div key={field} className="space-y-2">
                  <Label htmlFor={id + field}>
                    {t(`events.review.${field}`)}
                  </Label>
                  <EventDateTimePicker
                    id={id + field}
                    value={scope[field]}
                    aria-invalid={invalidRange}
                    aria-describedby={invalidRange ? id : undefined}
                    onChange={(value) => change({ ...scope, [field]: value })}
                  />
                </div>
              ))}
              {invalidRange && (
                <p className="text-sm text-destructive" id={id} role="alert">
                  {t("events.settings.endDateMustBeAfterStart")}
                </p>
              )}
            </fieldset>
            {mutation.isError && (
              <p className="text-sm text-destructive" role="alert">
                {t("events.review.stale")}
              </p>
            )}
            {result?.changes && (
              <>
                <h3 className="text-sm font-semibold">
                  {t("events.review.changes", { count: result.changes.length })}
                </h3>
                {result.changes.map((row) => (
                  <p
                    key={row.memberId}
                    className="flex justify-between gap-3 text-sm"
                  >
                    <span>{names.get(row.memberId) ?? row.memberId}</span>
                    <span className="shrink-0 tabular-nums">
                      {formatPoints(row.before)} → {formatPoints(row.after)} (
                      {formatSignedPoints(row.after - row.before)})
                    </span>
                  </p>
                ))}
              </>
            )}
          </div>
          <DialogActionFooter
            confirmType="button"
            onCancel={() => setOpen(false)}
            isPending={mutation.isPending}
            confirmDisabled={
              invalidRange ||
              Boolean(result?.previewId && !result.changes?.length)
            }
            onConfirm={submit}
            confirmLabel={t(
              result?.previewId
                ? "events.review.confirm"
                : "events.review.preview",
            )}
            cancelLabel={t("common.cancel")}
          />
        </ScrollableDialogContent>
      </Dialog>
    </>
  );
}
