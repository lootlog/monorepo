import { LINK_CLASS_NAME } from "@/components/ui/button";
import {
  formatChangelogDay,
  type ChangelogEntryType,
  type ChangelogItem,
} from "@lootlog/changelog/changelog";
import { docsPageUrl } from "@lootlog/domain/public-sites";
import { cn } from "cn";
import { UnreadDot } from "@/components/unread-dot";
import { LANGUAGE, useTranslation } from "@/i18n/translation";

type WhatsNewEntryProps = {
  item: ChangelogItem;
  isUnread: boolean;
};

const TYPE_BADGE_CLASSES = {
  feature: "ll:border-primary ll:bg-primary ll:text-primary-foreground",
  improvement: "ll:border-foreground/40 ll:text-foreground",
  fix: "ll:border-border ll:text-muted-foreground",
} satisfies Record<ChangelogEntryType, string>;

export const WhatsNewEntry = ({ item, isUnread }: WhatsNewEntryProps) => {
  const { t } = useTranslation();

  return (
    <article className="ll:flex ll:flex-col ll:gap-1.5 ll:border-b ll:border-border ll:px-2 ll:py-2.5 ll:last:border-b-0">
      <div className="ll:flex ll:items-center ll:gap-2">
        <span
          className={cn(
            "ll:shrink-0 ll:rounded-full ll:border ll:px-2 ll:text-[11px] ll:font-semibold ll:leading-[18px]",
            TYPE_BADGE_CLASSES[item.type],
          )}
        >
          {t(`settings.whatsNew.types.${item.type}`)}
        </span>
        <span className="ll:min-w-0 ll:truncate ll:text-xs ll:text-muted-foreground">
          {item.surfaces
            .map((surface) => t(`settings.whatsNew.surfaces.${surface}`))
            .join(" · ")}
        </span>
        <time
          dateTime={item.date}
          className="ll:ml-auto ll:shrink-0 ll:text-xs ll:tabular-nums ll:text-muted-foreground"
        >
          {formatChangelogDay(item.date, LANGUAGE)}
        </time>
      </div>
      <h4 className="ll:m-0 ll:flex ll:items-baseline ll:gap-1.5 ll:text-[13px] ll:font-semibold ll:leading-[18px] ll:text-pretty ll:text-foreground">
        {isUnread ? (
          <>
            <UnreadDot />
            <span className="ll:sr-only">{t("settings.whatsNew.unread")}</span>
          </>
        ) : null}
        {item.title}
      </h4>
      {item.summary ? (
        <p className="ll:m-0 ll:text-xs ll:leading-[17px] ll:text-pretty ll:text-muted-foreground">
          {item.summary}
        </p>
      ) : null}
      {item.docs ? (
        <a
          href={docsPageUrl(item.docs)}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            "ll:self-start ll:text-xs ll:font-semibold",
            LINK_CLASS_NAME,
          )}
        >
          {t("settings.whatsNew.howItWorks")}
        </a>
      ) : null}
    </article>
  );
};
