import { QueryErrorNotice } from "@/components/common/query-error-notice";
import { ScoringEvidenceFields } from "../scoring/scoring-evidence-fields";
import {
  EVENT_SCORING_EVIDENCE_FACTORS,
  type EventScoringEvidence,
} from "@lootlog/domain/scoring";
import { Checkbox } from "@lootlog/ui/components/checkbox";
import { useState, useId } from "react";
import { useTranslation } from "react-i18next";
import {
  useCorrectEventAttendance,
  useGetGuildMembers,
} from "@lootlog/client/main";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "@lootlog/ui/lib/toast";
import { Label } from "@lootlog/ui/components/label";
import { Button } from "@lootlog/ui/components/button";
import { Input } from "@lootlog/ui/components/input";
import { ConfirmDialog } from "@lootlog/ui/components/confirm-dialog";
import type { KillDetail } from "../../hooks/queries/use-kill-detail";
import { invalidateKillQueries } from "../../hooks/mutations/invalidate-kill-queries";
import { EventDateTimePicker } from "../shared/event-date-time-picker";
import { EventSelect } from "../shared/event-select";
import { toDateTimeLocalValue } from "../../utils/date-time-local";

function changedEvidence(
  initial: EventScoringEvidence,
  evidence: EventScoringEvidence,
) {
  const changes: EventScoringEvidence = {};

  for (const factor of EVENT_SCORING_EVIDENCE_FACTORS) {
    if ((initial[factor] ?? null) !== (evidence[factor] ?? null))
      changes[factor] = evidence[factor] ?? null;
  }

  return changes;
}

export function AttendanceCorrection({
  guildId,
  eventId,
  kill,
}: {
  guildId: string;
  eventId: string;
  kill: KillDetail;
}) {
  const { t } = useTranslation();
  const replaceId = useId();
  const rangeErrorId = useId();
  const [expanded, setExpanded] = useState(false);
  const [member, setMember] = useState("");
  const earliest = new Date(kill.minSpawnTimeAtKill);

  const latest = new Date(
    Math.min(Date.parse(kill.killedAt), Date.parse(kill.maxSpawnTimeAtKill)),
  );

  const min = toDateTimeLocalValue(earliest);
  const max = toDateTimeLocalValue(latest);
  const [from, setFrom] = useState(min);
  const [to, setTo] = useState(max);
  const [reason, setReason] = useState("");
  const client = useQueryClient();
  const [replace, setReplace] = useState(false);
  const [edited, setEdited] = useState<EventScoringEvidence>();

  const participant = kill.points?.find(
    (row) => String(row.memberId) === member,
  );

  const initial = participant?.evidence ?? {};
  const evidence = edited ?? initial;
  const changes = changedEvidence(initial, evidence);
  const hasChanges = Object.keys(changes).length > 0;
  const invalidRange = from < min || to > max || from >= to;
  const invalid = replace ? invalidRange : !participant || !hasChanges;

  const members = useGetGuildMembers({ guildId }, undefined, {
    query: { enabled: expanded },
  });

  const names = new Map(
    members.data?.map((person) => [String(person.id), person.name]),
  );

  const correct = useCorrectEventAttendance();

  const submit = async () => {
    try {
      await correct.mutateAsync({
        pathParams: { guildId, eventId, killId: kill.id },
        data: {
          memberId: Number(member),
          ...(hasChanges && { evidence: changes }),
          ...(replace && {
            from:
              from === min
                ? kill.minSpawnTimeAtKill
                : new Date(from).toISOString(),
            to:
              to === max
                ? new Date(
                    Math.min(
                      Date.parse(kill.killedAt),
                      Date.parse(kill.maxSpawnTimeAtKill),
                    ),
                  ).toISOString()
                : new Date(to).toISOString(),
          }),
          reason: reason.trim(),
        },
      });
      invalidateKillQueries(client, guildId, eventId);
      toast.success(t("events.review.done"));
      setExpanded(false);
      setReason("");
      setMember("");
      setEdited(undefined);
      setReplace(false);
    } catch (error) {
      toast.error(t("events.review.failed"));
      throw error;
    }
  };

  return (
    <div className="border-b p-3 sm:px-4">
      <Button
        size="sm"
        variant="chip"
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
      >
        {t("events.review.attendance")}
      </Button>
      {expanded && (
        <div className="mt-3 grid max-w-3xl items-start gap-4 sm:grid-cols-2">
          {members.isError && (
            <div className="sm:col-span-2">
              <QueryErrorNotice
                message={t("events.error")}
                isRetrying={members.isFetching}
                onRetry={() => void members.refetch()}
              />
            </div>
          )}
          <EventSelect
            disabled={!names.size}
            label={t("events.ranking.player")}
            value={member}
            values={["", ...names.keys()]}
            describe={(value) =>
              names.get(value) ??
              t(members.isLoading ? "common.loading" : "events.review.choose")
            }
            onChange={(next) => {
              setMember(next);
              setEdited(undefined);
              setReplace(false);
              setReason("");
              setFrom(min);
              setTo(max);
            }}
          />
          <Label className="grid min-w-0 gap-2">
            {t("events.respawn.reason")}
            <Input
              value={reason}
              required
              maxLength={300}
              onChange={(e) => setReason(e.target.value)}
            />
          </Label>
          {member && (
            <>
              <ScoringEvidenceFields evidence={evidence} onChange={setEdited} />
              <div className="sm:col-span-2 flex items-center gap-2">
                <Checkbox
                  id={replaceId}
                  checked={replace}
                  onCheckedChange={setReplace}
                />
                <Label htmlFor={replaceId}>{t("events.review.replace")}</Label>
              </div>
            </>
          )}
          {replace && (
            <>
              {(["from", "to"] as const).map((field) => (
                <div key={field} className="grid min-w-0 gap-2">
                  <Label htmlFor={rangeErrorId + field}>
                    {t("events.review." + field)}
                  </Label>
                  <EventDateTimePicker
                    id={rangeErrorId + field}
                    required
                    aria-invalid={invalidRange}
                    aria-describedby={invalidRange ? rangeErrorId : undefined}
                    min={earliest}
                    max={latest}
                    value={field === "from" ? from : to}
                    onChange={field === "from" ? setFrom : setTo}
                  />
                </div>
              ))}
              {invalidRange && (
                <p
                  role="alert"
                  id={rangeErrorId}
                  className="text-sm text-destructive sm:col-span-2"
                >
                  {t("events.review.invalidRange")}
                </p>
              )}
            </>
          )}
          <div className="sm:col-span-2 flex justify-end">
            <ConfirmDialog
              title={t("events.review.attendance")}
              description={t(
                replace
                  ? "events.review.consequences"
                  : "events.review.evidenceOnly",
                {
                  name: names.get(member),
                },
              )}
              trigger={<Button>{t("events.review.confirm")}</Button>}
              confirmButtonLabel={t("events.review.confirm")}
              cancelButtonLabel={t("common.cancel")}
              disabled={!member || !reason.trim() || invalid}
              onConfirm={submit}
              pending={correct.isPending}
            />
          </div>
        </div>
      )}
    </div>
  );
}
