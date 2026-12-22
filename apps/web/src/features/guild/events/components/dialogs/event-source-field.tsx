import { useTranslation } from "react-i18next";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useListEvents } from "@lootlog/client/main";
import { toast } from "@lootlog/ui/lib/toast";
import { upperFirst } from "es-toolkit";
import { EventSelect } from "../shared/event-select";
import { isEventTemplate } from "../../utils/event-activity";
import {
  fetchEventConfiguration,
  type eventConfiguration,
} from "../../utils/event-configuration";

type EventSourceFieldProps = {
  guildId: string;
  canScore: boolean;
  disabled: boolean;
  onLoading: (loading: boolean) => void;
  onSelect: (
    configuration: ReturnType<typeof eventConfiguration> | null,
  ) => void;
};

export function EventSourceField({
  guildId,
  canScore,
  disabled,
  onLoading,
  onSelect,
}: EventSourceFieldProps) {
  const { t } = useTranslation();
  const client = useQueryClient();

  const { data: events = [] } = useListEvents(
    { guildId },
    { activeOnly: false },
  );

  const [source, setSource] = useState("");

  if (!events.length) return null;

  const choices = new Map(
    [...events]
      .sort((a, b) => Number(isEventTemplate(b)) - Number(isEventTemplate(a)))
      .map((event) => [
        event.id,
        [
          event.name,
          upperFirst(event.world),
          ...(event.status === "DRAFT" && !isEventTemplate(event)
            ? [t("events.draft")]
            : []),
        ].join(" · "),
      ]),
  );

  const select = async (eventId: string) => {
    if (!eventId) {
      setSource("");
      onSelect(null);

      return;
    }

    onLoading(true);

    try {
      onSelect(
        await fetchEventConfiguration(client, { guildId, eventId }, canScore),
      );
      setSource(eventId);
    } catch {
      toast.error(t("events.createDialog.sourceError"));
    }

    onLoading(false);
  };

  return (
    <div className="space-y-2">
      <EventSelect
        label={t("events.createDialog.source")}
        value={source}
        values={["", ...choices.keys()]}
        describe={(id) => choices.get(id) ?? t("events.createDialog.blank")}
        onChange={(id) => void select(id)}
        disabled={disabled}
      />
      {source && (
        <p role="status" className="text-xs text-muted-foreground">
          {t(
            canScore
              ? "events.createDialog.sourceCopied"
              : "events.createDialog.sourceCopiedWithoutScoring",
          )}
        </p>
      )}
    </div>
  );
}
