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
import { revealControl } from "@/utils/reveal-control";
import { EventSelect } from "./event-select";
import type { EventTargetRef } from "./event-selection";

const t = getFixedT("events");

type Props = {
  map: EventMapResponseDto;
  targetRef: EventTargetRef;
  relief: boolean;
  submit: (action: () => Promise<void>) => void;
  pending: boolean;
};

export function EventMemberPicker({
  map,
  targetRef,
  relief,
  submit,
  pending,
}: Props) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(relief ? "all" : "");
  const { guildId, eventId } = targetRef;

  const members = useGuildMembersSummary(
    { guildId },
    { query: { enabled: open || relief } },
  );

  const items = (members.data ?? [])
    .filter(
      (member) =>
        !relief || !map.assignedMembers.some((item) => item.id === member.id),
    )
    .map((member) => ({
      id: String(member.id),
      name: member.name,
    }));

  const memberId = Number(selected);
  const assigned = map.assignedMembers.some((member) => member.id === memberId);
  const params = { guildId, eventId, mapId: map.id };

  if (relief) {
    const everyone = selected === "all";
    const choices = [{ id: "all", name: t("everyone") }, ...items];

    return (
      <>
        <div className="ll:min-w-0 ll:flex-1">
          <EventSelect
            label={t("pickMember")}
            value={selected}
            items={choices}
            onChange={setSelected}
          />
        </div>
        {members.isError && (
          <Button
            size="xs"
            variant="quiet"
            onClick={() => void members.refetch()}
          >
            {t("retry")}
          </Button>
        )}
        <Button
          size="xs"
          variant="outline"
          className="ll:text-[11px]"
          title={t("requestHint")}
          disabled={
            pending ||
            (!everyone && !items.some((item) => item.id === selected))
          }
          onClick={() =>
            submit(() =>
              requestEventRelief(
                params,
                everyone ? {} : { toMemberId: memberId },
              ),
            )
          }
        >
          {t("help")}
        </Button>
      </>
    );
  }

  return (
    <details onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="ll-custom-cursor-pointer ll:text-selected">
        {t("manage")}
      </summary>
      {open &&
        (members.isError ? (
          <Button size="xs" onClick={() => void members.refetch()}>
            {t("retry")}
          </Button>
        ) : members.isPending ? (
          t("loading")
        ) : (
          <div ref={revealControl} className="ll:flex ll:flex-wrap ll:gap-1">
            <EventSelect
              label={t("person")}
              items={items}
              value={selected}
              onChange={setSelected}
            />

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
          </div>
        ))}
    </details>
  );
}
