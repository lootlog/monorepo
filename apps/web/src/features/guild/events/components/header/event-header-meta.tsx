import { formatNumber } from "@lootlog/domain/locale";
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
  <DetailBarFacts className="gap-y-1 @max-[36rem]/detail-bar:flex @max-[36rem]/detail-bar:flex-wrap @max-[36rem]/detail-bar:gap-x-3">
    <DetailBarFact
      className="@max-[36rem]/detail-bar:[&>span:first-child]:sr-only"
      wrap
      label={t("events.header.status")}
    >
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
    <DetailBarFact
      className="@max-[36rem]/detail-bar:[&>span:first-child]:sr-only"
      wrap
      label={t("events.header.world")}
    >
      {upperFirst(event.world)}
    </DetailBarFact>
    {event.heroNpcs.some((hero) => hero.guardMode !== "AUTOMATIC") && (
      <DetailBarFact
        className="@max-[36rem]/detail-bar:w-full"
        wrap="row"
        label={t("events.header.assignmentTimeout")}
      >
        <Tooltip>
          <TooltipTrigger
            render={
              <button
                type="button"
                className="text-left rounded-sm underline decoration-muted-foreground/60 decoration-dotted underline-offset-4 focus-ring"
              >
                {event.signupOpensAt
                  ? t("events.header.signupOpensAt", {
                      date: formatDateTimeShort(new Date(event.signupOpensAt)),
                    })
                  : t("events.header.assignmentTimeoutValue", {
                      minutes: formatNumber(
                        event.assignmentTimeoutMinutes ?? 5,
                      ),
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
    <DetailBarFact
      className="@max-[36rem]/detail-bar:w-full"
      wrap="row"
      label={t("events.header.dates")}
    >
      {eventDateRangeLabel}
    </DetailBarFact>
  </DetailBarFacts>
);
