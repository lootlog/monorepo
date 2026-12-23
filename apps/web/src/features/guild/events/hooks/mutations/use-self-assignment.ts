import { useQueryClient } from "@tanstack/react-query";
import {
  useSelfAssignEventMember,
  useSelfUnassignEventMember,
} from "@lootlog/client/main";
import { getApiErrorMessage } from "@lootlog/client/transport";
import { mapAsync } from "es-toolkit/array";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "@lootlog/ui/lib/toast";
import { getEventErrorKey } from "../../utils/event-error";
import { invalidateMapQueries } from "./invalidate-map-queries";

const CONCURRENT_CHANGES = 4;

const MESSAGES = {
  assign: {
    success: "events.maps.assignSuccess",
    many: "events.maps.selection.joined",
    partial: "events.maps.selection.joinedPartially",
  },
  leave: {
    success: "events.maps.unassignSuccess",
    many: "events.maps.selection.left",
    partial: "events.maps.selection.leftPartially",
  },
} as const;

export function useSelfAssignment(guildId: string, eventId: string) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const [pending, setPending] = useState(0);
  const assign = useSelfAssignEventMember();
  const leave = useSelfUnassignEventMember();

  const change = async (
    mapIds: readonly string[],
    action: keyof typeof MESSAGES,
  ) => {
    const mutation = action === "assign" ? assign : leave;
    const messages = MESSAGES[action];

    setPending((count) => count + 1);

    let failure: string | undefined;

    const outcomes = await mapAsync(
      mapIds,
      async (mapId) => {
        try {
          await mutation.mutateAsync({
            pathParams: { guildId, eventId, mapId },
          });

          return null;
        } catch (error) {
          failure = getApiErrorMessage(error);

          return mapId;
        }
      },
      { concurrency: CONCURRENT_CHANGES },
    );

    const failed = outcomes.filter((mapId) => mapId !== null);
    const changed = mapIds.length - failed.length;

    if (changed === 0)
      toast.error(
        t(
          getEventErrorKey(
            failure,
            action === "assign"
              ? "events.maps.assignError"
              : "events.maps.unassignError",
          ),
        ),
      );
    else if (failed.length > 0)
      toast.warning(t(messages.partial, { changed, count: mapIds.length }));
    else
      toast.success(
        t(mapIds.length === 1 ? messages.success : messages.many, {
          count: changed,
        }),
      );

    setPending((count) => count - 1);
    invalidateMapQueries(client, guildId, eventId);

    return failed;
  };

  return {
    assign: (mapIds: readonly string[]) => change(mapIds, "assign"),
    leave: (mapIds: readonly string[]) => change(mapIds, "leave"),
    pending,
  };
}
