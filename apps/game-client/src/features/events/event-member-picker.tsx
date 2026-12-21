import { useState } from "react";
import { getFixedT } from "@/i18n/translation";
import {
  assignEventMember,
  unassignEventMember,
  requestEventRelief,
  type EventMapResponseDto,
} from "@lootlog/client/main";
import { Button } from "@/components/ui/button";
import { useGuildMembersSummary } from "@/hooks/api/guild-members-summary-query";
import { revealEventControl } from "./event-scroll";
import { EventSelect } from "./event-select";
import type { EventTargetRef } from "./event-selection";

const t = getFixedT("events");

type Props = {
  map: EventMapResponseDto;
  targetRef: EventTargetRef;
  manage: boolean;
  relief: boolean;
  submit: (action: () => Promise<void>) => void;
  pending: boolean;
};

export function EventMemberPicker({
  map,
  targetRef,
  manage,
  relief,
  submit,
  pending,
}: Props) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState("");
  const { guildId, eventId } = targetRef;

  const members = useGuildMembersSummary(
    { guildId },
    { query: { enabled: open } },
  );

  const items = (members.data ?? []).map((member) => ({
    id: String(member.id),
    name: member.name,
  }));

  const memberId = Number(selected);
  const assigned = map.assignedMembers.some((member) => member.id === memberId);
  const params = { guildId, eventId, mapId: map.id };

  return (
    <details onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="ll-custom-cursor-pointer ll:text-selected">
        {t(manage ? "manage" : "pickMember")}
      </summary>
      {open &&
        (members.isError ? (
          <Button size="xs" onClick={() => void members.refetch()}>
            {t("retry")}
          </Button>
        ) : members.isPending ? (
          t("loading")
        ) : (
          <div
            ref={revealEventControl}
            className="ll:flex ll:flex-wrap ll:gap-1"
          >
            <EventSelect
              label={t("person")}
              items={items}
              value={selected}
              onChange={setSelected}
            />
            {manage && (
              <Button
                size="xs"
                variant="outline"
                disabled={!memberId || pending}
                onClick={() =>
                  submit(() =>
                    assigned
                      ? unassignEventMember(params, { memberId })
                      : assignEventMember(params, { memberId }),
                  )
                }
              >
                {t(assigned ? "unassign" : "assign")}
              </Button>
            )}
            {relief && (
              <Button
                size="xs"
                variant="outline"
                disabled={!memberId || assigned || pending}
                onClick={() =>
                  submit(() =>
                    requestEventRelief(params, { toMemberId: memberId }),
                  )
                }
              >
                {t("direct")}
              </Button>
            )}
          </div>
        ))}
    </details>
  );
}
