import { upperFirst } from "es-toolkit";
import { cn } from "cn";
import { RelativeTime } from "@/components/common/relative-time";

type Props = {
  type: string | undefined;
  typeClassName: string;
  world: string;
  location: string | undefined;
  occurredAt: string;
  now: number;
};

export function LiveFeedEventMeta({
  type,
  typeClassName,
  world,
  location,
  occurredAt,
  now,
}: Props) {
  return (
    <div className="mt-0.5 wrap-anywhere text-xs leading-4 text-muted-foreground">
      {type && (
        <>
          <span className={cn("font-medium", typeClassName)}>{type}</span>
          {" · "}
        </>
      )}
      {upperFirst(world)}
      <span className="whitespace-nowrap tabular-nums @2xl:absolute @2xl:col-start-4 @2xl:col-end-5 @2xl:row-start-1 @2xl:row-end-2 @2xl:inset-0 @2xl:flex @2xl:items-center @2xl:justify-end">
        <span aria-hidden className="@2xl:hidden">
          {" "}
          ·{" "}
        </span>
        <RelativeTime at={occurredAt} now={now} />
      </span>
      {location && (
        <span className="block @2xl:inline @2xl:before:content-['·'] @2xl:before:mx-1">
          {location}
        </span>
      )}
    </div>
  );
}
