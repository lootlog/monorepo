import { useTranslation } from "react-i18next";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  getListEventMapsQueryOptions,
  getShowEventQueryOptions,
  useListEvents,
} from "@lootlog/client/main";
import { toast } from "@lootlog/ui/lib/toast";
import { Button } from "@lootlog/ui/components/button";
import { EventSelect } from "../shared/event-select";
import { isEventTemplate } from "../../utils/event-activity";
import { eventConfiguration } from "../../utils/event-configuration";

export function CopyEventConfig({
  guildId,
  canScore,
  onSelect,
  onLoading,
  disabled,
}: {
  guildId: string;
  canScore: boolean;
  onLoading: (loading: boolean) => void;
  disabled: boolean;
  onSelect: (values: ReturnType<typeof eventConfiguration>) => void;
}) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const { data } = useListEvents({ guildId }, { activeOnly: false });
  const [source, setSource] = useState("");

  const choices = new Map(
    [...(data ?? [])]
      .sort((a, b) => Number(isEventTemplate(b)) - Number(isEventTemplate(a)))
      .map((event) => [
        event.id,
        event.name +
          " · " +
          event.world +
          (event.status === "DRAFT" && !isEventTemplate(event)
            ? " · " + t("events.draft")
            : ""),
      ]),
  );

  const copy = async () => {
    if (!source) return;
    onLoading(true);

    try {
      const params = { guildId, eventId: source };

      const [event, maps] = await Promise.all([
        client.fetchQuery({
          ...getShowEventQueryOptions(params),
          staleTime: 0,
        }),
        client.fetchQuery({
          ...getListEventMapsQueryOptions(params),
          staleTime: 0,
        }),
      ]);

      onSelect(eventConfiguration(event, maps, canScore));
    } catch {
      toast.error(t("events.error"));
    }

    onLoading(false);
  };

  if (!choices.size) return null;

  return (
    <div className="grid items-end gap-3 border-b pb-4 sm:grid-cols-[minmax(0,1fr)_auto]">
      <EventSelect
        label={t("events.wizard.source")}
        value={source}
        values={["", ...choices.keys()]}
        describe={(id) => choices.get(id) ?? t("events.wizard.blank")}
        onChange={setSource}
        disabled={disabled}
      />
      <Button
        type="button"
        disabled={disabled || !source}
        variant="outline"
        onClick={copy}
      >
        {t("events.wizard.copy")}
      </Button>
      {!canScore && (
        <p className="text-xs text-muted-foreground sm:col-span-2">
          {t("events.wizard.copyScoring")}
        </p>
      )}
    </div>
  );
}
