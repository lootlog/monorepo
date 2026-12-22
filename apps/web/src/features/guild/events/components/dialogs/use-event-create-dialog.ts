import { useGuildId } from "@/hooks/context/use-guild-id";
import { useGuildPermissions } from "@/hooks/api/use-guild-permissions";
import {
  getGetWorldMapQueryOptions,
  getListEventsQueryKey,
  useCreateEvent,
  useGetWorldsByGuildId,
} from "@lootlog/client/main";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "@lootlog/ui/lib/toast";
import { canConfigureScoring } from "../../utils/event-access";
import {
  createEventDraft,
  getCatalogMaps,
  toEventRequest,
  withEventKind,
  type DraftTarget,
  type EventKind,
} from "../../utils/event-draft";

export interface EventCreateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function useEventCreateDialog({ onOpenChange }: EventCreateDialogProps) {
  const { t } = useTranslation();
  const guildId = useGuildId() ?? "";
  const { data: access } = useGuildPermissions();
  const canScore = canConfigureScoring(access);
  const navigate = useNavigate();
  const client = useQueryClient();
  const create = useCreateEvent();
  const { data: worlds = [] } = useGetWorldsByGuildId({ guildId });
  const [values, setValues] = useState(createEventDraft);
  const [submitted, setSubmitted] = useState(false);
  const [copying, setCopying] = useState(false);
  const [mapLookups, setMapLookups] = useState(0);
  const [discarding, setDiscarding] = useState(false);

  const world = values.world ?? (worlds.length === 1 ? (worlds[0] ?? "") : "");

  const busy = copying || mapLookups > 0 || create.isPending;

  const errors = {
    name: !values.name.trim(),
    world: !world.trim(),
    endsAt: Boolean(
      values.kind === "TIMED" &&
      values.endsAt &&
      values.endsAt <= values.startsAt,
    ),
  };

  const addTargets = async (added: DraftTarget[]) => {
    setValues((current) => ({
      ...current,
      targets: [
        ...current.targets,
        ...added.map((target) => withEventKind(target, current.kind)),
      ],
    }));
    setMapLookups((count) => count + 1);

    const found = new Map(
      await Promise.all(
        added.map(async (target) => {
          const areas = await client
            .fetchQuery(getGetWorldMapQueryOptions({ npcName: target.npcName }))
            .catch(() => []);

          return [
            target.npcName,
            getCatalogMaps(target, areas).map((map) => ({
              mapId: map.id,
              mapName: map.name,
            })),
          ] as const;
        }),
      ),
    );

    setValues((current) => ({
      ...current,
      targets: current.targets.map((target) =>
        target.maps.length
          ? target
          : { ...target, maps: found.get(target.npcName) ?? target.maps },
      ),
    }));
    setMapLookups((count) => count - 1);
  };

  const changeKind = (kind: EventKind) =>
    setValues((current) => ({
      ...current,
      kind,
      targets: current.targets.map((target) => withEventKind(target, kind)),
    }));

  const save = async (status: "PUBLISHED" | "DRAFT") => {
    if (!guildId || busy) return;
    setSubmitted(true);

    if (errors.name || errors.world || errors.endsAt) return;

    try {
      const event = await create.mutateAsync({
        pathParams: { guildId },
        data: { ...toEventRequest({ ...values, world }, canScore), status },
      });

      void client.invalidateQueries({
        queryKey: getListEventsQueryKey({ guildId }),
      });
      toast.success(
        t(
          status === "DRAFT"
            ? "events.createDialog.draftSaved"
            : "events.createDialog.success",
        ),
      );
      onOpenChange(false);
      void navigate({
        to: "/$guildId/events/$eventId",
        params: { guildId, eventId: event.id },
      });
    } catch {
      toast.error(t("events.createDialog.error"));
    }
  };

  const close = () => {
    if (create.isPending) return;

    if (values.name.trim() || values.targets.length) setDiscarding(true);
    else onOpenChange(false);
  };

  return {
    t,
    guildId,
    canScore,
    values,
    setValues,
    world,
    worlds,
    submitted,
    errors,
    busy,
    setCopying,
    addTargets,
    changeKind,
    save,
    close,
    discarding,
    setDiscarding,
  };
}
