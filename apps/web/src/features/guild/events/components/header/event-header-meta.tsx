import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@lootlog/ui/components/tooltip";
import { cn } from "cn";
import { upperFirst } from "es-toolkit";
import { formatDateTimeShort } from "../../utils/format-date";
import type { useEventHeader } from "../../use-event-header";
import { DetailBarFact } from "@/components/common/detail-bar-fact";
import { DetailBarFacts } from "@/components/common/detail-bar-facts";

type EventHeaderMetaProps = Pick<
  ReturnType<typeof useEventHeader>,
  "t" | "eventStatusVariant" | "eventStatusLabel" | "eventDateRangeLabel"
> & {
  event: NonNullable<ReturnType<typeof useEventHeader>["event"]>;
};

const STATUS_TEXT_CLASS = {
  live: "text-signal-live",
  outline: "text-foreground",
  secondary: "text-muted-foreground",
} as const;

export const EventHeaderMeta = ({
  t,
  event,
  eventStatusVariant,
  eventStatusLabel,
  eventDateRangeLabel,
}: EventHeaderMetaProps) => (
  <DetailBarFacts className="grid-cols-[auto_minmax(0,1fr)] gap-y-1.5">
    <DetailBarFact label={t("events.header.status")}>
      <span
        className={cn(
          "flex items-center gap-1.5",
          STATUS_TEXT_CLASS[eventStatusVariant],
        )}
      >
        <span aria-hidden className="size-2 shrink-0 rounded-full bg-current" />
        {eventStatusLabel}
      </span>
    </DetailBarFact>
    <DetailBarFact label={t("events.header.world")}>
      {upperFirst(event.world)}
    </DetailBarFact>
    {event.heroNpcs.some((hero) => hero.guardMode !== "AUTOMATIC") && (
      <DetailBarFact label={t("events.header.assignmentTimeout")}>
        <Tooltip>
          <TooltipTrigger
            render={
              <button
                type="button"
                className="truncate rounded-sm underline decoration-muted-foreground/60 decoration-dotted underline-offset-4 focus-ring"
              >
                {event.signupOpensAt
                  ? t("events.header.signupOpensAt", {
                      date: formatDateTimeShort(new Date(event.signupOpensAt)),
                    })
                  : t("events.header.assignmentTimeoutValue", {
                      minutes: event.assignmentTimeoutMinutes ?? 5,
                    })}
              </button>
            }
          />
          <TooltipContent>
            <p>{t("events.header.assignmentTimeoutTooltip")}</p>
          </TooltipContent>
        </Tooltip>
      </DetailBarFact>
    )}
    <DetailBarFact label={t("events.header.dates")}>
      {eventDateRangeLabel}
    </DetailBarFact>
  </DetailBarFacts>
);
