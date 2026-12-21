import { useQueryClient } from "@tanstack/react-query";
import {
  useSelfAssignEventMember,
  useSelfUnassignEventMember,
} from "@lootlog/client/main";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "@lootlog/ui/lib/toast";
import { invalidateMapQueries } from "./invalidate-map-queries";

export function useSelfAssignment(guildId: string, eventId: string) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const [pending, setPending] = useState(0);
  const assign = useSelfAssignEventMember();
  const leave = useSelfUnassignEventMember();

  const change = async (mapId: string, join: boolean) => {
    setPending((n) => n + 1);

    try {
      const mutation = join ? assign : leave;
      await mutation.mutateAsync({ pathParams: { guildId, eventId, mapId } });
      toast.success(
        t(join ? "events.maps.assignSuccess" : "events.maps.unassignSuccess"),
      );
    } catch {
      toast.error(
        t(join ? "events.maps.assignError" : "events.maps.unassignError"),
      );
    }

    setPending((n) => n - 1);
    invalidateMapQueries(client, guildId, eventId, mapId);
  };

  return {
    assign: (id: string) => change(id, true),
    leave: (id: string) => change(id, false),
    pending,
  };
}
